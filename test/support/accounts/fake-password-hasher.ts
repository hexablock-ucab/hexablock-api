import { PasswordHasher } from '../../../src/modules/accounts/application/ports/password-hasher';
import { PasswordHash } from '../../../src/modules/accounts/domain/password-hash';
import { PlainPassword } from '../../../src/modules/accounts/domain/plain-password';

const FAKE_HASH_PREFIX = '$argon2id$v=19$m=65536,t=3,p=4$fake$';

export class FakePasswordHasher implements PasswordHasher {
  public readonly decoyVerifications: string[] = [];

  public verifyAgainstDecoy(plainPassword: PlainPassword): Promise<void> {
    this.decoyVerifications.push(plainPassword.value);
    return Promise.resolve();
  }

  public hash(plainPassword: PlainPassword): Promise<PasswordHash> {
    return Promise.resolve(PasswordHash.create(`${FAKE_HASH_PREFIX}${plainPassword.value}`));
  }

  public verify(plainPassword: PlainPassword, passwordHash: PasswordHash): Promise<boolean> {
    return Promise.resolve(passwordHash.value === `${FAKE_HASH_PREFIX}${plainPassword.value}`);
  }
}
