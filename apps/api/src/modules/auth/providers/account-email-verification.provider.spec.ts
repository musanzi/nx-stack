import { EventBus } from '@nestjs/cqrs';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { AuthenticationRegistry } from '@nestjs/authentication';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { User } from '@api/modules/users/entities';
import { IUserResponse } from '@api/modules/users/interfaces';
import { EmailVerificationRequestedEvent } from '../events';
import { AccountEmailVerificationProvider } from './account-email-verification.provider';

describe('AccountEmailVerificationProvider', () => {
  const execute = vi.fn();
  const set = vi.fn();
  const where = vi.fn();
  const updateQuery = {
    update: () => updateQuery,
    set: (...args: unknown[]) => (set(...args), updateQuery),
    where: (...args: unknown[]) => (where(...args), updateQuery),
    execute
  };
  const users = { findOneOrFail: vi.fn(), update: vi.fn(), createQueryBuilder: () => updateQuery };
  const publish = vi.fn();
  const registerHandler = vi.fn();
  let provider: AccountEmailVerificationProvider;

  beforeEach(async () => {
    execute.mockReset().mockResolvedValue({ affected: 0 });
    set.mockReset();
    where.mockReset();
    users.findOneOrFail.mockReset();
    users.update.mockReset().mockResolvedValue({ affected: 0 });
    publish.mockReset();
    const module = await Test.createTestingModule({
      providers: [
        AccountEmailVerificationProvider,
        { provide: getRepositoryToken(User), useValue: users },
        { provide: EventBus, useValue: { publish } },
        { provide: AuthenticationRegistry, useValue: { registerHandler } }
      ]
    }).compile();
    provider = module.get(AccountEmailVerificationProvider);
  });

  it('registers itself as the email verification handler', () => {
    expect(registerHandler).toHaveBeenCalledWith('emailVerification', provider);
  });

  it('emails the link to the address being verified', async () => {
    users.findOneOrFail.mockResolvedValue({ id: 'user-1', name: 'Alice', email: 'alice@example.com' });
    await provider.send({
      userId: 'user-1',
      email: 'new@example.com',
      url: 'https://app.example.com/auth/verify-email?token=abc',
      expiresAt: new Date()
    });
    expect(publish).toHaveBeenCalledWith(
      new EmailVerificationRequestedEvent(
        { name: 'Alice', email: 'new@example.com' },
        'https://app.example.com/auth/verify-email?token=abc'
      )
    );
  });

  it('marks the current address verified when the link was sent to it', async () => {
    users.update.mockResolvedValue({ affected: 1 });
    await expect(provider.markVerified('user-1', 'alice@example.com')).resolves.toBe(true);
    expect(users.update).toHaveBeenCalledWith({ id: 'user-1', email: 'alice@example.com' }, { emailVerified: true });
    expect(execute).not.toHaveBeenCalled();
  });

  it('replaces the email with the pending address the link was sent to', async () => {
    execute.mockResolvedValue({ affected: 1 });
    await expect(provider.markVerified('user-1', 'new@example.com')).resolves.toBe(true);
    expect(set).toHaveBeenCalledWith(expect.objectContaining({ pendingEmail: null, emailVerified: true }));
    expect(where).toHaveBeenCalledWith('id = :userId AND "pendingEmail" = :email', {
      userId: 'user-1',
      email: 'new@example.com'
    });
  });

  it('verifies nothing when the address is neither current nor pending anymore', async () => {
    await expect(provider.markVerified('user-1', 'old@example.com')).resolves.toBe(false);
  });

  it.each([
    [true, true],
    [false, false]
  ])('reports emailVerified=%s as verified=%s', (emailVerified, expected) => {
    expect(provider.isVerified({ emailVerified } as IUserResponse)).toBe(expected);
  });
});
