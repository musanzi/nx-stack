import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { QueryBus } from '@nestjs/cqrs';
import { Test } from '@nestjs/testing';
import { SignInService } from '@nestjs/authentication';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ValidateCredentials } from '../../queries';
import { SignIn } from '../impl';
import { SignInHandler } from './sign-in.handler';

describe('SignInHandler', () => {
  const user = { id: 'user-1', email: 'alice@example.com', emailVerified: true, roles: ['user'] };
  const execute = vi.fn();
  const signIn = vi.fn();
  let handler: SignInHandler;

  beforeEach(async () => {
    execute.mockReset();
    signIn.mockReset().mockResolvedValue({});
    const module = await Test.createTestingModule({
      providers: [
        SignInHandler,
        { provide: QueryBus, useValue: { execute } },
        { provide: SignInService, useValue: { signIn } }
      ]
    }).compile();
    handler = module.get(SignInHandler);
  });

  it('starts a session for valid credentials and returns the user', async () => {
    execute.mockResolvedValue(user);
    await expect(handler.execute(new SignIn({ email: user.email, password: 'secret' }))).resolves.toEqual(user);
    expect(execute).toHaveBeenCalledWith(new ValidateCredentials(user.email, 'secret'));
    expect(signIn).toHaveBeenCalledWith(user.id, { method: 'password' });
  });

  it('answers invalid credentials with 401 and starts no session', async () => {
    execute.mockResolvedValue(null);
    await expect(handler.execute(new SignIn({ email: user.email, password: 'wrong' }))).rejects.toThrow(
      new UnauthorizedException('Les identifiants saisis sont invalides')
    );
    expect(signIn).not.toHaveBeenCalled();
  });

  it('refuses an account whose email is not verified yet and starts no session', async () => {
    execute.mockResolvedValue({ ...user, emailVerified: false });
    await expect(handler.execute(new SignIn({ email: user.email, password: 'secret' }))).rejects.toThrow(
      ForbiddenException
    );
    expect(signIn).not.toHaveBeenCalled();
  });
});
