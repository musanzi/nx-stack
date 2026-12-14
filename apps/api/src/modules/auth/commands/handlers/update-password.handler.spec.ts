import { BadRequestException } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { SignInService } from '@nestjs/authentication';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { UpdateUser } from '@api/modules/users/commands';
import { User } from '@api/modules/users/entities';
import { IUserResponse } from '@api/modules/users/interfaces';
import { PasswordVerifier } from '../../providers';
import { UpdatePassword } from '../impl';
import { UpdatePasswordHandler } from './update-password.handler';

describe('UpdatePasswordHandler', () => {
  const user = { id: 'user-1', email: 'alice@example.com', name: 'Alice', roles: ['user'] } as IUserResponse;
  const getOneOrFail = vi.fn();
  const queryBuilder = { addSelect: () => queryBuilder, where: () => queryBuilder, getOneOrFail };
  const execute = vi.fn();
  const verify = vi.fn();
  const signIn = vi.fn();
  let handler: UpdatePasswordHandler;

  beforeEach(async () => {
    getOneOrFail.mockReset().mockResolvedValue({ id: user.id, password: 'stored-hash' });
    execute.mockReset().mockResolvedValue(user);
    verify.mockReset().mockResolvedValue(true);
    signIn.mockReset().mockResolvedValue({});
    const module = await Test.createTestingModule({
      providers: [
        UpdatePasswordHandler,
        { provide: getRepositoryToken(User), useValue: { createQueryBuilder: () => queryBuilder } },
        { provide: CommandBus, useValue: { execute } },
        { provide: PasswordVerifier, useValue: { verify } },
        { provide: SignInService, useValue: { signIn } }
      ]
    }).compile();
    handler = module.get(UpdatePasswordHandler);
  });

  it('changes the password after checking the current one and keeps this browser signed in', async () => {
    await expect(
      handler.execute(new UpdatePassword(user, { currentPassword: 'old-password', password: 'new-password' }))
    ).resolves.toEqual(user);
    expect(verify).toHaveBeenCalledWith('old-password', 'stored-hash');
    expect(execute).toHaveBeenCalledWith(new UpdateUser(user.id, { password: 'new-password' }));
    expect(signIn).toHaveBeenCalledWith(user.id, { method: 'password' });
  });

  it.each([undefined, 'wrong-password'])(
    'refuses the change when the current password is %j and does not touch sessions',
    async (currentPassword) => {
      verify.mockResolvedValue(false);
      await expect(
        handler.execute(new UpdatePassword(user, { currentPassword, password: 'new-password' }))
      ).rejects.toThrow(BadRequestException);
      expect(execute).not.toHaveBeenCalled();
      expect(signIn).not.toHaveBeenCalled();
    }
  );

  it('lets an account without a password set its first one', async () => {
    getOneOrFail.mockResolvedValue({ id: user.id, password: null });
    await handler.execute(new UpdatePassword(user, { password: 'new-password' }));
    expect(verify).not.toHaveBeenCalled();
    expect(execute).toHaveBeenCalledWith(new UpdateUser(user.id, { password: 'new-password' }));
  });

  it('does not start a new session when the update fails', async () => {
    execute.mockRejectedValue(new BadRequestException('Mise à jour impossible'));
    await expect(
      handler.execute(new UpdatePassword(user, { currentPassword: 'old-password', password: 'new-password' }))
    ).rejects.toThrow('Mise à jour impossible');
    expect(signIn).not.toHaveBeenCalled();
  });
});
