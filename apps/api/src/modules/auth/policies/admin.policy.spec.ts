import { describe, expect, it } from 'vitest';
import { IUserResponse } from '@api/modules/users/interfaces';
import { AdminPolicy } from './admin.policy';

describe('AdminPolicy', () => {
  const policy = new AdminPolicy();
  const userWith = (roles: string[]) => ({ id: 'user-1', roles }) as IUserResponse;

  it('lets administrators administer', () => {
    expect(policy.administer(userWith(['user', 'admin']))).toBe(true);
  });

  it.each([[[]], [['user']]])('refuses users with roles %j', (roles) => {
    expect(policy.administer(userWith(roles))).toBe(false);
  });

  it('refuses guests', () => {
    expect(policy.administer(null)).toBe(false);
  });
});
