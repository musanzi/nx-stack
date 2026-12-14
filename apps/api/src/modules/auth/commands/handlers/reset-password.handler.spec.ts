import { BadRequestException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PasswordResetService } from '@nestjs/authentication';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ResetPassword } from '../impl';
import { ResetPasswordHandler } from './reset-password.handler';

describe('ResetPasswordHandler', () => {
  const reset = vi.fn();
  let handler: ResetPasswordHandler;

  beforeEach(async () => {
    reset.mockReset();
    const module = await Test.createTestingModule({
      providers: [ResetPasswordHandler, { provide: PasswordResetService, useValue: { reset } }]
    }).compile();
    handler = module.get(ResetPasswordHandler);
  });

  it('resets the password with the emailed token', async () => {
    reset.mockResolvedValue({ userId: 'user-1' });
    await expect(
      handler.execute(new ResetPassword({ token: 'token', password: 'new-password' }))
    ).resolves.toBeUndefined();
    expect(reset).toHaveBeenCalledWith('token', 'new-password');
  });

  it('rejects an unknown, used or expired token', async () => {
    reset.mockResolvedValue(null);
    await expect(handler.execute(new ResetPassword({ token: 'used', password: 'new-password' }))).rejects.toThrow(
      BadRequestException
    );
  });
});
