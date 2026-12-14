import { Inject, Injectable, OnApplicationShutdown } from '@nestjs/common';
import {
  AuthenticationStorage,
  EmailTokenPurpose,
  EmailTokenRecord,
  EmailTokenStore,
  OidcStateStore,
  OidcTransaction,
  SessionRecord,
  SessionStore
} from '@nestjs/authentication';
import { AUTHENTICATION_REDIS, AuthenticationRedisClient } from './redis-client.provider';

const EXPIRED_KEY_GRACE_MS = 24 * 60 * 60 * 1000;

const SESSION = { records: 'auth:session:', expiry: 'auth:expiry:session' };
const OIDC_STATE = { records: 'auth:oidc-state:', expiry: 'auth:expiry:oidc-state' };
const EMAIL_TOKEN = { records: 'auth:email-token:', expiry: 'auth:expiry:email-token' };
const USER_SESSIONS_PREFIX = 'auth:user-sessions:';
const USER_EMAIL_TOKENS_PREFIX = 'auth:user-email-tokens:';

type RecordKind = typeof SESSION;

const SAVE_RECORD = `
local expired = redis.call('ZRANGEBYSCORE', KEYS[2], '-inf', ARGV[4])
for _, expiredId in ipairs(expired) do
  local expiredKey = ARGV[7] .. expiredId
  local expiredIndex = redis.call('HGET', expiredKey, 'index')
  redis.call('DEL', expiredKey)
  if expiredIndex and expiredIndex ~= '' then redis.call('SREM', expiredIndex, expiredId) end
end
redis.call('ZREMRANGEBYSCORE', KEYS[2], '-inf', ARGV[4])
redis.call('HSET', KEYS[1], 'record', ARGV[1], 'kind', ARGV[2], 'lastActiveAt', ARGV[3], 'index', KEYS[3])
redis.call('PEXPIRE', KEYS[1], ARGV[5])
redis.call('ZADD', KEYS[2], ARGV[8], ARGV[6])
if KEYS[3] ~= '' then
  redis.call('SADD', KEYS[3], ARGV[6])
  if redis.call('PTTL', KEYS[3]) < tonumber(ARGV[5]) then redis.call('PEXPIRE', KEYS[3], ARGV[5]) end
end
return 1
`;

const TOUCH_SESSION = `
local current = redis.call('HGET', KEYS[1], 'lastActiveAt')
if current and tonumber(current) < tonumber(ARGV[1]) then
  redis.call('HSET', KEYS[1], 'lastActiveAt', ARGV[1])
end
return 1
`;

const CONSUME_RECORD = `
local values = redis.call('HMGET', KEYS[1], 'record', 'kind', 'index')
if not values[1] then return false end
if ARGV[1] ~= '' and values[2] ~= ARGV[1] then return false end
redis.call('DEL', KEYS[1])
redis.call('ZREM', KEYS[2], ARGV[2])
if values[3] and values[3] ~= '' then redis.call('SREM', values[3], ARGV[2]) end
return values[1]
`;

const DELETE_INDEXED_GROUP = `
local ids = redis.call('SMEMBERS', KEYS[1])
for _, id in ipairs(ids) do
  redis.call('DEL', ARGV[1] .. id)
  redis.call('ZREM', KEYS[2], id)
end
redis.call('DEL', KEYS[1])
return #ids
`;

type StoredSession = Omit<SessionRecord, 'lastActiveAt' | 'extra'>;

@Injectable()
export class RedisAuthenticationStore implements SessionStore, OidcStateStore, EmailTokenStore, OnApplicationShutdown {
  constructor(
    @Inject(AUTHENTICATION_REDIS)
    private readonly redis: AuthenticationRedisClient,
    storage: AuthenticationStorage
  ) {
    storage.registerSource({ sessions: this, oidcStates: this, emailTokens: this });
  }

  async onApplicationShutdown(): Promise<void> {
    if (this.redis.isOpen) await this.redis.close();
  }

  async getSession(id: string): Promise<SessionRecord | undefined> {
    const [record, lastActiveAt] = await this.redis.hmGet(SESSION.records + id, ['record', 'lastActiveAt']);
    if (!record || !lastActiveAt) return undefined;
    const stored = JSON.parse(String(record)) as StoredSession;
    return {
      ...stored,
      createdAt: new Date(stored.createdAt),
      expiresAt: new Date(stored.expiresAt),
      lastActiveAt: new Date(Number(lastActiveAt))
    };
  }

  async createSession(record: SessionRecord): Promise<void> {
    const { lastActiveAt, ...stored } = record;
    await this.save(SESSION, {
      id: record.id,
      record: JSON.stringify(stored satisfies StoredSession),
      kind: 'session',
      lastActiveAt,
      createdAt: record.createdAt,
      expiresAt: record.expiresAt,
      ownerIndex: USER_SESSIONS_PREFIX + record.userId
    });
  }

  async touchSession(id: string, lastActiveAt: Date): Promise<void> {
    await this.redis.eval(TOUCH_SESSION, { keys: [SESSION.records + id], arguments: [String(lastActiveAt.getTime())] });
  }

  async deleteSession(id: string): Promise<boolean> {
    return (await this.consume(SESSION, id, '')) !== undefined;
  }

  async listUserSessions(userId: string): Promise<SessionRecord[]> {
    const ids = Array.from(await this.redis.sMembers(USER_SESSIONS_PREFIX + userId), String);
    const sessions = await Promise.all(ids.map((id) => this.getSession(id)));
    const staleIds = ids.filter((_, index) => !sessions[index]);
    if (staleIds.length) await this.redis.sRem(USER_SESSIONS_PREFIX + userId, staleIds);
    return sessions.filter((session): session is SessionRecord => Boolean(session));
  }

  async deleteUserSessions(userId: string): Promise<void> {
    await this.deleteGroup(SESSION, USER_SESSIONS_PREFIX + userId);
  }

  async saveOidcState(transaction: OidcTransaction): Promise<void> {
    await this.save(OIDC_STATE, {
      id: transaction.state,
      record: JSON.stringify(transaction),
      kind: 'oidc-state',
      lastActiveAt: transaction.createdAt,
      createdAt: transaction.createdAt,
      expiresAt: transaction.expiresAt,
      ownerIndex: ''
    });
  }

  async consumeOidcState(state: string): Promise<OidcTransaction | undefined> {
    const stored = await this.consume(OIDC_STATE, state, '');
    if (!stored) return undefined;
    const transaction = JSON.parse(stored) as OidcTransaction;
    return { ...transaction, createdAt: new Date(transaction.createdAt), expiresAt: new Date(transaction.expiresAt) };
  }

  async saveEmailToken(record: EmailTokenRecord): Promise<void> {
    await this.save(EMAIL_TOKEN, {
      id: record.id,
      record: JSON.stringify(record),
      kind: record.purpose,
      lastActiveAt: record.createdAt,
      createdAt: record.createdAt,
      expiresAt: record.expiresAt,
      ownerIndex: this.userEmailTokensKey(record.userId, record.purpose)
    });
  }

  async consumeEmailToken(id: string, purpose: EmailTokenPurpose): Promise<EmailTokenRecord | undefined> {
    const stored = await this.consume(EMAIL_TOKEN, id, purpose);
    if (!stored) return undefined;
    const record = JSON.parse(stored) as EmailTokenRecord;
    return { ...record, createdAt: new Date(record.createdAt), expiresAt: new Date(record.expiresAt) };
  }

  async deleteUserEmailTokens(userId: string, purpose: EmailTokenPurpose): Promise<void> {
    await this.deleteGroup(EMAIL_TOKEN, this.userEmailTokensKey(userId, purpose));
  }

  private async save(
    kind: RecordKind,
    entry: {
      id: string;
      record: string;
      kind: string;
      lastActiveAt: Date;
      createdAt: Date;
      expiresAt: Date;
      ownerIndex: string;
    }
  ): Promise<void> {
    const lifetime = Math.max(entry.expiresAt.getTime() - entry.createdAt.getTime(), 0);
    await this.redis.eval(SAVE_RECORD, {
      keys: [kind.records + entry.id, kind.expiry, entry.ownerIndex],
      arguments: [
        entry.record,
        entry.kind,
        String(entry.lastActiveAt.getTime()),
        String(entry.createdAt.getTime()),
        String(lifetime + EXPIRED_KEY_GRACE_MS),
        entry.id,
        kind.records,
        String(entry.expiresAt.getTime())
      ]
    });
  }

  private async consume(kind: RecordKind, id: string, requiredKind: string): Promise<string | undefined> {
    const stored = await this.redis.eval(CONSUME_RECORD, {
      keys: [kind.records + id, kind.expiry],
      arguments: [requiredKind, id]
    });
    return stored === null || stored === undefined ? undefined : String(stored);
  }

  private async deleteGroup(kind: RecordKind, ownerIndex: string): Promise<void> {
    await this.redis.eval(DELETE_INDEXED_GROUP, { keys: [ownerIndex, kind.expiry], arguments: [kind.records] });
  }

  private userEmailTokensKey(userId: string, purpose: EmailTokenPurpose): string {
    return `${USER_EMAIL_TOKENS_PREFIX}${userId}:${purpose}`;
  }
}
