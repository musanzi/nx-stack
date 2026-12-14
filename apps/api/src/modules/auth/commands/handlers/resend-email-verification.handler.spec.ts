import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { EmailVerificationService } from '@nestjs/authentication';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { User } from '@api/modules/users/entities';
import { ResendEmailVerification } from '../impl';
import { ResendEmailVerificationHandler } from './resend-email-verification.handler';

describe('ResendEmailVerificationHandler', () => {
  const getOne = vi.fn();
  const where = vi.fn();
  const queryBuilder = { where: (...args: unknown[]) => (where(...args), queryBuilder), getOne };
  const send = vi.fn();
  let handler: ResendEmailVerificationHandler;

  beforeEach(async () => {
    getOne.mockReset();
    where.mockReset();
    send.mockReset().mockResolvedValue({ expiresAt: new Date() });
    const module = await Test.createTestingModule({
      providers: [
        ResendEmailVerificationHandler,
        { provide: getRepositoryToken(User), useValue: { createQueryBuilder: () => queryBuilder } },
        { provide: EmailVerificationService, useValue: { send } }
      ]
    }).compile();
    handler = module.get(ResendEmailVerificationHandler);
  });

  async function resend(email: string): Promise<void> {
    await handler.execute(new ResendEmailVerification({ email }));
    await vi.waitFor(() => expect(getOne).toHaveBeenCalled());
    await new Promise((resolve) => setImmediate(resolve));
  }

  it('sends a new link to an unverified account found case-insensitively', async () => {
    getOne.mockResolvedValue({ id: 'user-1', email: 'Alice@Example.com', emailVerified: false });
    await resend(' Alice@Example.com ');
    expect(where).toHaveBeenCalledWith('LOWER(user.email) = :email', { email: 'alice@example.com' });
    expect(send).toHaveBeenCalledWith({ id: 'user-1', email: 'Alice@Example.com' });
  });

  it.each([null, { id: 'user-1', email: 'alice@example.com', emailVerified: true }])(
    'answers the same without sending for %j',
    async (user) => {
      getOne.mockResolvedValue(user);
      await resend('alice@example.com');
      expect(send).not.toHaveBeenCalled();
    }
  );

  it('answers before the lookup fails', async () => {
    getOne.mockRejectedValue(new Error('database down'));
    await expect(handler.execute(new ResendEmailVerification({ email: 'alice@example.com' }))).resolves.toBeUndefined();
  });
});
