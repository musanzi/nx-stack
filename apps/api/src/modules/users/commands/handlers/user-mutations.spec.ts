import { BadRequestException, NotFoundException } from '@nestjs/common';
import { QueryBus } from '@nestjs/cqrs';
import { Test } from '@nestjs/testing';
import { EmailVerificationService, PasswordHasher, SessionService } from '@nestjs/authentication';
import { getRepositoryToken } from '@nestjs/typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { userFixture } from '@api/shared/testing/fixtures';
import { User } from '../../entities';
import { DeleteUser, UpdateUser } from '../impl';
import { DeleteUserHandler } from './delete-user.handler';
import { UpdateUserHandler } from './update-user.handler';

describe('User mutations', () => {
  const user = userFixture();
  const getExists = vi.fn();
  const queryBuilder = { withDeleted: () => queryBuilder, where: () => queryBuilder, getExists };
  const repository = {
    findOneOrFail: vi.fn(),
    merge: vi.fn(),
    save: vi.fn(),
    softDelete: vi.fn(),
    createQueryBuilder: () => queryBuilder
  };
  const send = vi.fn();
  const execute = vi.fn();
  const hash = vi.fn();
  const revokeAll = vi.fn();
  let update: UpdateUserHandler;
  let remove: DeleteUserHandler;

  beforeEach(async () => {
    repository.findOneOrFail.mockReset().mockResolvedValue(user);
    getExists.mockReset().mockResolvedValue(false);
    send.mockReset().mockResolvedValue({ expiresAt: new Date() });
    repository.merge.mockReset().mockImplementation((entity, patch) => ({ ...entity, ...patch }));
    repository.save.mockReset().mockResolvedValue(user);
    repository.softDelete.mockReset().mockResolvedValue({ affected: 1 });
    execute.mockReset().mockResolvedValue(user);
    hash.mockReset().mockImplementation(async (password: string) => `scrypt:${password}`);
    revokeAll.mockReset().mockResolvedValue(undefined);
    const module = await Test.createTestingModule({
      providers: [
        UpdateUserHandler,
        DeleteUserHandler,
        { provide: getRepositoryToken(User), useValue: repository },
        { provide: QueryBus, useValue: { execute } },
        { provide: PasswordHasher, useValue: { hash } },
        { provide: SessionService, useValue: { revokeAll } },
        { provide: EmailVerificationService, useValue: { send } }
      ]
    }).compile();
    update = module.get(UpdateUserHandler);
    remove = module.get(DeleteUserHandler);
  });

  it('keeps the verified email and sends a verification link to a new address', async () => {
    await update.execute(new UpdateUser(user.id, { email: ' new@example.com ' }));
    const saved = repository.save.mock.calls[0][0];
    expect(saved.email).toBe(user.email);
    expect(saved.pendingEmail).toBe('new@example.com');
    expect(send).toHaveBeenCalledWith({ id: user.id, email: 'new@example.com' });
  });

  it('cancels a pending change when the current address is submitted again', async () => {
    repository.findOneOrFail.mockResolvedValue(userFixture({ pendingEmail: 'new@example.com' }));
    await update.execute(new UpdateUser(user.id, { email: user.email.toUpperCase() }));
    expect(repository.save).toHaveBeenCalledWith(expect.objectContaining({ email: user.email, pendingEmail: null }));
    expect(send).not.toHaveBeenCalled();
  });

  it('refuses an address that belongs to another account without writing or sending', async () => {
    getExists.mockResolvedValue(true);
    await expect(update.execute(new UpdateUser(user.id, { email: 'taken@example.com' }))).rejects.toThrow(
      new BadRequestException('Cette adresse e-mail est déjà utilisée')
    );
    expect(repository.save).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });

  it('sends no verification link when saving fails', async () => {
    repository.save.mockRejectedValue(new Error('write failed'));
    await expect(update.execute(new UpdateUser(user.id, { email: 'new@example.com' }))).rejects.toThrow(
      'Mise à jour impossible'
    );
    expect(send).not.toHaveBeenCalled();
  });

  it('stores the hash of a new password and ends every session of the user', async () => {
    await update.execute(new UpdateUser(user.id, { password: 'new-password' }));
    expect(repository.save).toHaveBeenCalledWith(expect.objectContaining({ password: 'scrypt:new-password' }));
    expect(revokeAll).toHaveBeenCalledWith(user.id);
  });

  it('keeps sessions when the password is unchanged', async () => {
    await update.execute(new UpdateUser(user.id, { name: 'Updated' }));
    expect(hash).not.toHaveBeenCalled();
    expect(revokeAll).not.toHaveBeenCalled();
  });

  it.each([
    { roles: ['role-2'], expected: [{ id: 'role-2' }] },
    { roles: [], expected: [] }
  ])('maps explicitly supplied role IDs on update: %j', async ({ roles, expected }) => {
    await expect(update.execute(new UpdateUser(user.id, { name: 'Updated', roles }))).resolves.toEqual(user);
    expect(repository.save).toHaveBeenCalledWith(expect.objectContaining({ name: 'Updated', roles: expected }));
  });

  it('leaves role changes unspecified when no roles were supplied', async () => {
    await update.execute(new UpdateUser(user.id, { name: 'Updated' }));
    expect(repository.merge).toHaveBeenCalledWith(user, expect.objectContaining({ roles: undefined }));
  });

  it('rejects an absent ID before lookup or writing', async () => {
    await expect(update.execute(new UpdateUser('', { name: 'Updated' }))).rejects.toThrow(BadRequestException);
    expect(repository.findOneOrFail).not.toHaveBeenCalled();
    expect(repository.save).not.toHaveBeenCalled();
  });

  it('does not save when the account lookup fails', async () => {
    repository.findOneOrFail.mockRejectedValue(new Error('missing'));
    await expect(update.execute(new UpdateUser(user.id, {}))).rejects.toThrow('Mise à jour impossible');
    expect(repository.save).not.toHaveBeenCalled();
  });

  it('does not refresh the account if saving fails', async () => {
    repository.save.mockRejectedValue(new Error('write failed'));
    await expect(update.execute(new UpdateUser(user.id, {}))).rejects.toThrow(BadRequestException);
    expect(execute).not.toHaveBeenCalled();
  });

  it('soft-deletes an existing account', async () => {
    await expect(remove.execute(new DeleteUser(user.id))).resolves.toBeUndefined();
    expect(repository.softDelete).toHaveBeenCalledWith(user.id);
  });

  it('does not delete a missing account and preserves the not-found error', async () => {
    execute.mockRejectedValue(new NotFoundException('missing'));
    await expect(remove.execute(new DeleteUser(user.id))).rejects.toThrow(NotFoundException);
    expect(repository.softDelete).not.toHaveBeenCalled();
  });

  it('translates a failed deletion', async () => {
    repository.softDelete.mockRejectedValue(new Error('write failed'));
    await expect(remove.execute(new DeleteUser(user.id))).rejects.toThrow('Suppression impossible');
  });
});
