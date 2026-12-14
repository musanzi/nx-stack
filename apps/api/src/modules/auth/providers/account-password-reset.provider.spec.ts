import { EventBus } from '@nestjs/cqrs';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { AuthenticationRegistry } from '@nestjs/authentication';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { User } from '@api/modules/users/entities';
import { ResetPasswordRequestedEvent } from '../events';
import { AccountPasswordResetProvider } from './account-password-reset.provider';

describe('AccountPasswordResetProvider', () => {
  const getOne = vi.fn();
  const where = vi.fn();
  const queryBuilder = {
    addSelect: () => queryBuilder,
    where: (...args: unknown[]) => (where(...args), queryBuilder),
    getOne
  };
  const users = { createQueryBuilder: () => queryBuilder, findOneOrFail: vi.fn(), update: vi.fn() };
  const publish = vi.fn();
  const registerHandler = vi.fn();
  let provider: AccountPasswordResetProvider;

  beforeEach(async () => {
    getOne.mockReset();
    where.mockReset();
    users.findOneOrFail.mockReset();
    users.update.mockReset();
    publish.mockReset();
    const module = await Test.createTestingModule({
      providers: [
        AccountPasswordResetProvider,
        { provide: getRepositoryToken(User), useValue: users },
        { provide: EventBus, useValue: { publish } },
        { provide: AuthenticationRegistry, useValue: { registerHandler } }
      ]
    }).compile();
    provider = module.get(AccountPasswordResetProvider);
  });

  it('registers itself as the password reset handler', () => {
    expect(registerHandler).toHaveBeenCalledWith('passwordReset', provider);
  });

  it('finds accounts case-insensitively and returns the stored address and hash', async () => {
    getOne.mockResolvedValue({ id: 'user-1', email: 'Alice@Example.com', password: 'stored-hash' });
    await expect(provider.findUser('alice@example.com')).resolves.toEqual({
      id: 'user-1',
      email: 'Alice@Example.com',
      passwordHash: 'stored-hash'
    });
    expect(where).toHaveBeenCalledWith('LOWER(user.email) = :email', { email: 'alice@example.com' });
  });

  it('reports an account without a password with a null hash', async () => {
    getOne.mockResolvedValue({ id: 'user-1', email: 'alice@example.com', password: null });
    await expect(provider.findUser('alice@example.com')).resolves.toEqual(
      expect.objectContaining({ passwordHash: null })
    );
  });

  it('returns null for an unknown address', async () => {
    getOne.mockResolvedValue(null);
    await expect(provider.findUser('nobody@example.com')).resolves.toBeNull();
  });

  it('emails the link to the stored address', async () => {
    users.findOneOrFail.mockResolvedValue({ id: 'user-1', name: 'Alice', email: 'Alice@Example.com' });
    await provider.send({
      userId: 'user-1',
      email: 'Alice@Example.com',
      url: 'https://app.example.com/auth/reset-password?token=abc',
      expiresAt: new Date()
    });
    expect(publish).toHaveBeenCalledWith(
      new ResetPasswordRequestedEvent(
        { name: 'Alice', email: 'Alice@Example.com' },
        'https://app.example.com/auth/reset-password?token=abc'
      )
    );
  });

  it('stores the hash it is given as is', async () => {
    await provider.updatePassword('user-1', 'scrypt-hash');
    expect(users.update).toHaveBeenCalledWith({ id: 'user-1' }, { password: 'scrypt-hash' });
  });
});
