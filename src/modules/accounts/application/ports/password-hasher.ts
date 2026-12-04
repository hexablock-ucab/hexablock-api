import { PasswordHash } from '../../domain/password-hash';
import { PlainPassword } from '../../domain/plain-password';

export interface PasswordHasher {
  hash(plainPassword: PlainPassword): Promise<PasswordHash>;
  verify(plainPassword: PlainPassword, passwordHash: PasswordHash): Promise<boolean>;
}
