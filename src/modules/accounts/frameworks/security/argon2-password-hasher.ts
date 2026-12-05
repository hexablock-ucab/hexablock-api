import argon2 from 'argon2';
import { PasswordHasher } from '../../application/ports/password-hasher';
import { PasswordHash } from '../../domain/password-hash';
import { PlainPassword } from '../../domain/plain-password';

export class Argon2PasswordHasher implements PasswordHasher {
  public async hash(plainPassword: PlainPassword): Promise<PasswordHash> {
    const encoded = await argon2.hash(plainPassword.value, {
      type: argon2.argon2id,
    });
    return PasswordHash.create(encoded);
  }

  public async verify(plainPassword: PlainPassword, passwordHash: PasswordHash): Promise<boolean> {
    try {
      return await argon2.verify(passwordHash.value, plainPassword.value);
    } catch {
      return false;
    }
  }
}
