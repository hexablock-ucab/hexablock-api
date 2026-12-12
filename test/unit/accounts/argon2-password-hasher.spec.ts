import { Argon2PasswordHasherTestApi } from '../../support/accounts/argon2-password-hasher.test-api';

describe('Argon2PasswordHasher', () => {
  it('should_write_the_owasp_argon2id_parameters_into_the_hash_when_a_password_is_hashed', async () => {
    const api = Argon2PasswordHasherTestApi.create();

    await api.whenPasswordIsHashed('correct horse battery staple');

    api.thenHashUsesTheOwaspParameters();
  });

  it('should_verify_a_hash_made_with_other_parameters_when_the_password_matches', async () => {
    const api = await Argon2PasswordHasherTestApi.create().givenHashMadeWithOtherParameters(
      'correct horse battery staple',
    );

    await api.whenPasswordIsVerified('correct horse battery staple');

    api.thenPasswordMatches();
  });
});
