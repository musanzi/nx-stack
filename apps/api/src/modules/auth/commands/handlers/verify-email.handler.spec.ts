import { BadRequestException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { EmailVerificationService } from '@nestjs/authentication';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { VerifyEmail } from '../impl';
import { VerifyEmailHandler } from './verify-email.handler';

describe('VerifyEmailHandler', () => {
  const verify = vi.fn();
  let handler: VerifyEmailHandler;

  beforeEach(async () => {
    verify.mockReset();
    const module = await Test.createTestingModule({
      providers: [VerifyEmailHandler, { provide: EmailVerificationService, useValue: { verify } }]
    }).compile();
    handler = module.get(VerifyEmailHandler);
  });

  it('verifies the address with the emailed token', async () => {
    verify.mockResolvedValue({ userId: 'user-1', email: 'alice@example.com' });
    await expect(handler.execute(new VerifyEmail({ token: 'token' }))).resolves.toBeUndefined();
    expect(verify).toHaveBeenCalledWith('token');
  });

  it('rejects an unknown, used or expired token', async () => {
    verify.mockResolvedValue(null);
    await expect(handler.execute(new VerifyEmail({ token: 'used' }))).rejects.toThrow(BadRequestException);
  });

  it('rejects a pending address another account took meanwhile without exposing details', async () => {
    verify.mockRejectedValue(new Error('duplicate key value violates unique constraint'));
    await expect(handler.execute(new VerifyEmail({ token: 'token' }))).rejects.toThrow(
      'Lien de vérification invalide ou expiré'
    );
  });
});
