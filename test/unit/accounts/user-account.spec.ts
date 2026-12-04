import { AccountsDomainTestApi } from '../../support/accounts/accounts-domain.test-api';

describe('Accounts domain model', () => {
  describe('Email', () => {
    it('should_trim_and_lowercase_email_when_created_with_mixed_case_and_spaces', () => {
      const api = AccountsDomainTestApi.create().givenOtherEmail('player@example.com');

      api.whenEmailIsCreated('  Player@Example.COM  ');

      api.thenEmailValueIs('player@example.com');
      api.thenEmailEqualsOtherIs(true);
    });

    it('should_reject_email_without_domain_when_creating_email', () => {
      const api = AccountsDomainTestApi.create();

      api.whenEmailIsCreated('player@');

      api.thenValidationErrorWasThrownForField('email');
    });

    it('should_reject_email_exceeding_254_characters_when_creating_email', () => {
      const api = AccountsDomainTestApi.create();
      const oversizedEmail = `${'a'.repeat(245)}@example.com`;

      api.whenEmailIsCreated(oversizedEmail);

      api.thenValidationErrorWasThrownForField('email');
    });
  });

  describe('Username', () => {
    it('should_preserve_display_case_and_compare_case_insensitively_when_created', () => {
      const api = AccountsDomainTestApi.create().givenOtherUsername('hexa_master');

      api.whenUsernameIsCreated('Hexa_Master');

      api.thenUsernameDisplaysAndNormalizesAs('Hexa_Master', 'hexa_master');
      api.thenUsernameEqualsOtherIs(true);
    });

    it('should_reject_username_shorter_than_three_characters_when_created', () => {
      const api = AccountsDomainTestApi.create();

      api.whenUsernameIsCreated('ab');

      api.thenValidationErrorWasThrownForField('username');
    });

    it('should_reject_username_with_disallowed_symbols_when_created', () => {
      const api = AccountsDomainTestApi.create();

      api.whenUsernameIsCreated('hexa-master!');

      api.thenValidationErrorWasThrownForField('username');
    });
  });

  describe('PlainPassword', () => {
    it('should_accept_passphrase_of_12_to_128_chars_without_composition_rules_when_created', () => {
      const api = AccountsDomainTestApi.create().givenOtherPlainPassword('alllowercase');

      api.whenPlainPasswordIsCreated('alllowercase');

      api.thenPlainPasswordIsAcceptedAndRedactedOnSerialization('alllowercase');
    });

    it('should_accept_maximum_length_128_character_password_when_created', () => {
      const api = AccountsDomainTestApi.create();
      const maxLengthPassword = 'a'.repeat(128);

      api.whenPlainPasswordIsCreated(maxLengthPassword);

      api.thenPlainPasswordIsAcceptedAndRedactedOnSerialization(maxLengthPassword);
    });

    it('should_reject_password_shorter_than_12_characters_when_created', () => {
      const api = AccountsDomainTestApi.create();

      api.whenPlainPasswordIsCreated('elevenchars');

      api.thenValidationErrorWasThrownForField('password');
    });

    it('should_reject_password_longer_than_128_characters_when_created', () => {
      const api = AccountsDomainTestApi.create();

      api.whenPlainPasswordIsCreated('a'.repeat(129));

      api.thenValidationErrorWasThrownForField('password');
    });
  });

  describe('PasswordHash', () => {
    it('should_accept_argon2id_hash_and_redact_serialization_when_created', () => {
      const encoded = '$argon2id$v=19$m=65536,t=3,p=4$salt$digest';
      const api = AccountsDomainTestApi.create().givenOtherPasswordHash(encoded);

      api.whenPasswordHashIsCreated(encoded);

      api.thenPasswordHashIsAcceptedAndRedacted(encoded);
    });

    it('should_reject_non_argon2id_hash_when_creating_password_hash', () => {
      const api = AccountsDomainTestApi.create();

      api.whenPasswordHashIsCreated('$2b$10$legacybcrypthash');

      api.thenValidationErrorWasThrownForField('passwordHash');
    });

    it('should_reject_empty_argon2id_payload_when_creating_password_hash', () => {
      const api = AccountsDomainTestApi.create();

      api.whenPasswordHashIsCreated('$argon2id$   ');

      api.thenValidationErrorWasThrownForField('passwordHash');
    });
  });

  describe('Role', () => {
    it('should_disallow_level_changes_when_role_is_player', () => {
      const api = AccountsDomainTestApi.create().givenOtherRole('PLAYER');

      api.whenRoleIsCreated('PLAYER');

      api.thenRoleHasPermissions('PLAYER', false);
    });

    it('should_allow_level_changes_when_role_is_admin', () => {
      const api = AccountsDomainTestApi.create().givenOtherRole('ADMIN');

      api.whenRoleIsCreated('ADMIN');

      api.thenRoleHasPermissions('ADMIN', true);
    });

    it('should_reject_unknown_role_name_when_creating_role', () => {
      const api = AccountsDomainTestApi.create();

      api.whenRoleIsCreated('MODERATOR');

      api.thenValidationErrorWasThrownForField('role');
    });
  });

  describe('UserAccount', () => {
    it('should_always_assign_player_role_when_registering_a_new_account', () => {
      const userId = '550e8400-e29b-41d4-a716-446655440000';
      const api = AccountsDomainTestApi.create().givenOtherAccount(
        userId,
        'different@example.com',
        'OtherName',
      );

      api.whenPlayerAccountIsRegistered(
        userId,
        'Player@Example.com',
        'Hexa_Master',
        '2026-12-01T12:00:00.000Z',
      );

      api.thenAccountHasState({
        userId,
        email: 'player@example.com',
        username: 'Hexa_Master',
        role: 'PLAYER',
        isAdmin: false,
        createdAtIso: '2026-12-01T12:00:00.000Z',
      });
      api.thenAccountEqualsOtherIs(true);
    });

    it('should_assign_admin_role_when_creating_an_admin_account', () => {
      const userId = '660e8400-e29b-41d4-a716-446655440001';
      const api = AccountsDomainTestApi.create();

      api.whenAdminAccountIsCreated(
        userId,
        'Admin@Example.com',
        'HexaAdmin',
        '2026-12-01T12:00:00.000Z',
      );

      api.thenAccountHasState({
        userId,
        email: 'admin@example.com',
        username: 'HexaAdmin',
        role: 'ADMIN',
        isAdmin: true,
        createdAtIso: '2026-12-01T12:00:00.000Z',
      });
    });

    it('should_rebuild_account_state_when_restoring_from_persistence', () => {
      const userId = '770e8400-e29b-41d4-a716-446655440002';
      const api = AccountsDomainTestApi.create();

      api.whenAccountIsRestored(
        userId,
        'restored@example.com',
        'RestoredUser',
        'ADMIN',
        new Date('2026-11-28T18:00:00.000Z'),
      );

      api.thenAccountHasState({
        userId,
        email: 'restored@example.com',
        username: 'RestoredUser',
        role: 'ADMIN',
        isAdmin: true,
        createdAtIso: '2026-11-28T18:00:00.000Z',
      });
    });

    it('should_reject_invalid_timestamp_when_restoring_an_account', () => {
      const api = AccountsDomainTestApi.create();

      api.whenAccountIsRestored(
        '770e8400-e29b-41d4-a716-446655440002',
        'restored@example.com',
        'RestoredUser',
        'PLAYER',
        new Date('invalid-date'),
      );

      api.thenValidationErrorWasThrownForField('createdAt');
    });
  });
});
