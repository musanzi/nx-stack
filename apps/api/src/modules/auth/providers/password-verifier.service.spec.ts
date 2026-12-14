import { PasswordHasher } from '@nestjs/authentication';
import { hashSync } from 'bcryptjs';
import { beforeAll, describe, expect, it } from 'vitest';
import { PasswordVerifier } from './password-verifier.service';

describe('PasswordVerifier', () => {
  const passwordHasher = new PasswordHasher({ logN: 10 });
  const verifier = new PasswordVerifier(passwordHasher);
  const legacyHash = hashSync('legacy-password', 4);
  let scryptHash: string;

  beforeAll(async () => {
    scryptHash = await passwordHasher.hash('current-password');
  });

  it('verifies scrypt hashes', async () => {
    await expect(verifier.verify('current-password', scryptHash)).resolves.toBe(true);
    await expect(verifier.verify('wrong-password', scryptHash)).resolves.toBe(false);
  });

  it('verifies legacy bcrypt hashes', async () => {
    await expect(verifier.verify('legacy-password', legacyHash)).resolves.toBe(true);
    await expect(verifier.verify('wrong-password', legacyHash)).resolves.toBe(false);
  });

  it.each([null, undefined, ''])('rejects any password for an account without a hash: %j', async (stored) => {
    await expect(verifier.verify('anything', stored)).resolves.toBe(false);
  });

  it('asks for a rehash of legacy hashes only', () => {
    expect(verifier.needsRehash(legacyHash)).toBe(true);
    expect(verifier.needsRehash(scryptHash)).toBe(false);
  });
});
