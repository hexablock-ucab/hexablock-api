import argon2 from 'argon2';
import { PasswordHasher } from '../../application/ports/password-hasher';
import { PasswordHash } from '../../domain/password-hash';
import { PlainPassword } from '../../domain/plain-password';

// OWASP Password Storage Cheat Sheet, Argon2id: m=19456 KiB (19 MiB), t=2, p=1 is one of the
// equivalent minimum configurations. It is the lightest of them in CPU time, which suits the small
// instance of the host (ADR-0002). The parameters travel inside each hash, so hashes made with
// other parameters still verify.
const ARGON2_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
} as const;

const DECOY_PASSWORD = 'decoy-password-that-matches-no-account';

export class Argon2PasswordHasher implements PasswordHasher {
  private readonly decoyHash: Promise<string> = argon2.hash(DECOY_PASSWORD, ARGON2_OPTIONS);

  public async hash(plainPassword: PlainPassword): Promise<PasswordHash> {
    const encoded = await argon2.hash(plainPassword.value, ARGON2_OPTIONS);
    return PasswordHash.create(encoded);
  }

  public async verifyAgainstDecoy(plainPassword: PlainPassword): Promise<void> {
    await this.verify(plainPassword, PasswordHash.create(await this.decoyHash));
  }

  public async verify(plainPassword: PlainPassword, passwordHash: PasswordHash): Promise<boolean> {
    try {
      return await argon2.verify(passwordHash.value, plainPassword.value);
    } catch {
      return false;
    }
  }
}
