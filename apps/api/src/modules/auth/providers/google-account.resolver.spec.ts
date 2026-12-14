import { EventBus } from '@nestjs/cqrs';
import { getDataSourceToken } from '@nestjs/typeorm';
import { Test } from '@nestjs/testing';
import { AuthenticationRegistry, OidcProfile } from '@nestjs/authentication';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { User, UserIdentity } from '@api/modules/users/entities';
import { WelcomeUserEvent } from '@api/modules/users/events';
import { Role } from '@api/modules/roles/entities';
import { GoogleAccountResolver } from './google-account.resolver';

describe('GoogleAccountResolver', () => {
  const profile: OidcProfile = {
    provider: 'google',
    subject: 'google-subject',
    email: 'Alice@Example.com',
    emailVerified: true,
    name: 'Alice',
    picture: 'https://example.com/alice.png',
    claims: {}
  };
  const role = { id: 'role-1', name: 'user' };
  const identities = { findOne: vi.fn(), insert: vi.fn() };
  const getOne = vi.fn();
  const queryBuilder = { addSelect: () => queryBuilder, where: vi.fn(() => queryBuilder), getOne };
  const users = {
    findOne: vi.fn(),
    update: vi.fn(),
    createQueryBuilder: () => queryBuilder,
    create: (data: Partial<User>) => data,
    save: vi.fn()
  };
  const roles = { findOneOrFail: vi.fn() };
  const repositories = new Map<unknown, unknown>([
    [UserIdentity, identities],
    [User, users],
    [Role, roles]
  ]);
  const manager = { getRepository: (entity: unknown) => repositories.get(entity) };
  const dataSource = { ...manager, transaction: vi.fn((work: (m: typeof manager) => unknown) => work(manager)) };
  const publish = vi.fn();
  let resolver: GoogleAccountResolver;

  beforeEach(async () => {
    identities.findOne.mockReset().mockResolvedValue(null);
    identities.insert.mockReset();
    getOne.mockReset().mockResolvedValue(null);
    users.findOne.mockReset();
    users.update.mockReset();
    users.save.mockReset().mockImplementation(async (data) => ({ id: 'new-user', ...data }));
    roles.findOneOrFail.mockReset().mockResolvedValue(role);
    publish.mockReset();
    const module = await Test.createTestingModule({
      providers: [
        GoogleAccountResolver,
        { provide: getDataSourceToken(), useValue: dataSource },
        { provide: EventBus, useValue: { publish } },
        { provide: AuthenticationRegistry, useValue: { registerHandler: vi.fn() } }
      ]
    }).compile();
    resolver = module.get(GoogleAccountResolver);
  });

  it('signs in the account already linked to the Google identity', async () => {
    identities.findOne.mockResolvedValue({ userId: 'user-1' });
    users.findOne.mockResolvedValue({ id: 'user-1' });
    await expect(resolver.resolveUser(profile, {}, {})).resolves.toEqual({ id: 'user-1' });
    expect(identities.insert).not.toHaveBeenCalled();
  });

  it('refuses a linked identity whose account was deleted', async () => {
    identities.findOne.mockResolvedValue({ userId: 'deleted-user' });
    users.findOne.mockResolvedValue(null);
    await expect(resolver.resolveUser(profile, {}, {})).resolves.toBeNull();
  });

  it('creates and links a new account for an unknown verified email', async () => {
    await expect(resolver.resolveUser(profile, {}, {})).resolves.toEqual({ id: 'new-user' });
    expect(users.save).toHaveBeenCalledWith(
      expect.objectContaining({
        email: profile.email,
        name: 'Alice',
        avatar: profile.picture,
        password: null,
        roles: [role]
      })
    );
    expect(identities.insert).toHaveBeenCalledWith({
      provider: 'google',
      subject: 'google-subject',
      userId: 'new-user'
    });
    expect(publish).toHaveBeenCalledWith(expect.any(WelcomeUserEvent));
    expect(queryBuilder.where).toHaveBeenCalledWith('LOWER(user.email) = :email', { email: 'alice@example.com' });
  });

  it('links an existing account that has no password and marks its address verified', async () => {
    getOne.mockResolvedValue({ id: 'invited-user', password: null, emailVerified: false });
    await expect(resolver.resolveUser(profile, {}, {})).resolves.toEqual({ id: 'invited-user' });
    expect(identities.insert).toHaveBeenCalledWith({
      provider: 'google',
      subject: 'google-subject',
      userId: 'invited-user'
    });
    expect(users.update).toHaveBeenCalledWith({ id: 'invited-user' }, { emailVerified: true });
    expect(users.save).not.toHaveBeenCalled();
    expect(publish).not.toHaveBeenCalled();
  });

  it('refuses to take over an existing password account by email', async () => {
    getOne.mockResolvedValue({ id: 'password-user', password: 'stored-hash' });
    await expect(resolver.resolveUser(profile, {}, {})).resolves.toBeNull();
    expect(identities.insert).not.toHaveBeenCalled();
  });

  it.each([
    { email: undefined, emailVerified: true },
    { email: 'alice@example.com', emailVerified: false }
  ])('refuses a profile without a verified email: %j', async (overrides) => {
    await expect(resolver.resolveUser({ ...profile, ...overrides }, {}, {})).resolves.toBeNull();
    expect(identities.insert).not.toHaveBeenCalled();
    expect(users.save).not.toHaveBeenCalled();
  });

  it('links the Google identity to the signed-in account on request', async () => {
    await expect(resolver.resolveUser(profile, {}, { linkTo: { id: 'password-user' } })).resolves.toEqual({
      id: 'password-user'
    });
    expect(identities.insert).toHaveBeenCalledWith({
      provider: 'google',
      subject: 'google-subject',
      userId: 'password-user'
    });
  });

  it('refuses to link a Google identity that belongs to another account', async () => {
    identities.findOne.mockResolvedValue({ userId: 'someone-else' });
    await expect(resolver.resolveUser(profile, {}, { linkTo: { id: 'password-user' } })).resolves.toBeNull();
    expect(identities.insert).not.toHaveBeenCalled();
  });
});
