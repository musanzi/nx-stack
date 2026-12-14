import { AuthenticationStorage } from '@nestjs/authentication';
import { authenticationStoreContract } from '@nestjs/authentication/testing';
import { afterAll, beforeAll, describe, it } from 'vitest';
import { AuthenticationRedisClient, createAuthenticationRedisClient } from './redis-client.provider';
import { RedisAuthenticationStore } from './redis-authentication.store';

const redisUrl = process.env.AUTH_STORE_TEST_REDIS_URL;

describe.skipIf(!redisUrl)('RedisAuthenticationStore contract', () => {
  let redis: AuthenticationRedisClient;

  beforeAll(async () => {
    redis = createAuthenticationRedisClient(redisUrl);
    await redis.connect();
  });

  afterAll(async () => {
    await redis?.close();
  });

  const cases = authenticationStoreContract(
    () => {
      const store = new RedisAuthenticationStore(redis, new AuthenticationStorage());
      return { sessions: store, oidcStates: store, emailTokens: store };
    },
    { contracts: ['sessions', 'oidcStates', 'emailTokens'], concurrent: true }
  );

  for (const contractCase of cases) {
    it(contractCase.name, () => contractCase.run());
  }
});
