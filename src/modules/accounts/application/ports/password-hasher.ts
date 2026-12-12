import { PasswordHash } from '../../domain/password-hash';
import { PlainPassword } from '../../domain/plain-password';

export interface PasswordHasher {
  hash(plainPassword: PlainPassword): Promise<PasswordHash>;
  verify(plainPassword: PlainPassword, passwordHash: PasswordHash): Promise<boolean>;
  /**
   * Spends the same time as `verify` against a hash that matches no account, so a sign-in for an
   * unknown email takes as long as one for a known email.
   */
  verifyAgainstDecoy(plainPassword: PlainPassword): Promise<void>;
}
