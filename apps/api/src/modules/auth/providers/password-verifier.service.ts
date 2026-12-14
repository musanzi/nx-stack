import { Injectable } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import { compare } from 'bcryptjs';

const LEGACY_BCRYPT_PREFIX = /^\$2[aby]\$/;

@Injectable()
export class PasswordVerifier {
  constructor(private readonly passwordHasher: PasswordHasher) {}

  async verify(password: string, storedHash: string | null | undefined): Promise<boolean> {
    if (!storedHash || !LEGACY_BCRYPT_PREFIX.test(storedHash)) {
      return this.passwordHasher.verify(password, storedHash);
    }

    const [matches] = await Promise.all([
      compare(password, storedHash),
      this.passwordHasher.verify(password, undefined)
    ]);
    return matches;
  }

  needsRehash(storedHash: string): boolean {
    return LEGACY_BCRYPT_PREFIX.test(storedHash) || this.passwordHasher.needsRehash(storedHash);
  }
}
