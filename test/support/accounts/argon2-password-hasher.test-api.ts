import argon2 from 'argon2';
import { PasswordHash } from '../../../src/modules/accounts/domain/password-hash';
import { PlainPassword } from '../../../src/modules/accounts/domain/plain-password';
import { Argon2PasswordHasher } from '../../../src/modules/accounts/frameworks/security/argon2-password-hasher';

export class Argon2PasswordHasherTestApi {
  private readonly hasher = new Argon2PasswordHasher();
  private storedHash: PasswordHash | undefined;
  private matches: boolean | undefined;

  public static create(): Argon2PasswordHasherTestApi {
    return new Argon2PasswordHasherTestApi();
  }

  public async givenHashMadeWithOtherParameters(password: string): Promise<this> {
    const encoded = await argon2.hash(password, {
      type: argon2.argon2id,
      memoryCost: 8192,
      timeCost: 4,
      parallelism: 2,
    });
    this.storedHash = PasswordHash.create(encoded);
    return this;
  }

  public async whenPasswordIsHashed(password: string): Promise<void> {
    this.storedHash = await this.hasher.hash(PlainPassword.create(password));
  }

  public async whenPasswordIsVerified(password: string): Promise<void> {
    this.matches = await this.hasher.verify(PlainPassword.create(password), this.requireHash());
  }

  public thenHashUsesTheOwaspParameters(): void {
    expect(this.requireHash().value).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
  }

  public thenPasswordMatches(): void {
    expect(this.matches).toBe(true);
  }

  private requireHash(): PasswordHash {
    if (!this.storedHash) {
      throw new Error('A hash must exist first');
    }
    return this.storedHash;
  }
}
