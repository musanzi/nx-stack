import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { PasswordHasher } from '@nestjs/authentication';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Role } from '@api/modules/roles/entities';
import { User } from '@api/modules/users/entities';
import { PasswordVerifier } from '../../providers';
import { ValidateCredentials } from '../impl';
import { ValidateCredentialsHandler } from './validate-credentials.handler';

describe('ValidateCredentialsHandler', () => {
  const getOne = vi.fn();
  const queryBuilder = {
    addSelect: () => queryBuilder,
    leftJoinAndSelect: () => queryBuilder,
    where: () => queryBuilder,
    getOne
  };
  const update = vi.fn();
  const verify = vi.fn();
  const needsRehash = vi.fn();
  const hash = vi.fn();
  const storedUser = () =>
    Object.assign(new User(), {
      id: 'user-1',
      email: 'alice@example.com',
      name: 'Alice',
      password: 'stored-hash',
      roles: [Object.assign(new Role(), { id: 'role-1', name: 'admin' })]
    });
  let handler: ValidateCredentialsHandler;

  beforeEach(async () => {
    getOne.mockReset().mockResolvedValue(storedUser());
    update.mockReset();
    verify.mockReset().mockResolvedValue(true);
    needsRehash.mockReset().mockReturnValue(false);
    hash.mockReset().mockResolvedValue('scrypt-hash');
    const module = await Test.createTestingModule({
      providers: [
        ValidateCredentialsHandler,
        { provide: getRepositoryToken(User), useValue: { createQueryBuilder: () => queryBuilder, update } },
        { provide: PasswordVerifier, useValue: { verify, needsRehash } },
        { provide: PasswordHasher, useValue: { hash } }
      ]
    }).compile();
    handler = module.get(ValidateCredentialsHandler);
  });

  it('returns the user with role names and without the password hash', async () => {
    const user = await handler.execute(new ValidateCredentials('alice@example.com', 'secret'));
    expect(user).toEqual(expect.objectContaining({ id: 'user-1', roles: ['admin'] }));
    expect(user).not.toHaveProperty('password');
    expect(update).not.toHaveBeenCalled();
  });

  it('checks a password even for an unknown email, so timing does not reveal accounts', async () => {
    getOne.mockResolvedValue(null);
    verify.mockResolvedValue(false);
    await expect(handler.execute(new ValidateCredentials('nobody@example.com', 'secret'))).resolves.toBeNull();
    expect(verify).toHaveBeenCalledWith('secret', undefined);
  });

  it('rejects a wrong password without rehashing', async () => {
    verify.mockResolvedValue(false);
    needsRehash.mockReturnValue(true);
    await expect(handler.execute(new ValidateCredentials('alice@example.com', 'wrong'))).resolves.toBeNull();
    expect(update).not.toHaveBeenCalled();
  });

  it('replaces a legacy hash with a scrypt hash after a successful sign in', async () => {
    needsRehash.mockReturnValue(true);
    await handler.execute(new ValidateCredentials('alice@example.com', 'secret'));
    expect(hash).toHaveBeenCalledWith('secret');
    expect(update).toHaveBeenCalledWith({ id: 'user-1' }, { password: 'scrypt-hash' });
  });
});
