import { DomainErrorTestApi } from '../../support/domain-error.test-api';

describe('DomainError', () => {
  it('should_preserve_code_message_and_details_when_created_with_details', () => {
    const api = DomainErrorTestApi.create();

    api.whenCreatedWith('VALIDATION_ERROR', 'Invalid score', [
      { field: 'score', issue: 'Must be zero or positive' },
    ]);

    api.thenMatches('VALIDATION_ERROR', 'Invalid score', [
      { field: 'score', issue: 'Must be zero or positive' },
    ]);
  });

  it('should_default_to_empty_details_when_created_without_details', () => {
    const api = DomainErrorTestApi.create();

    api.whenCreatedWith('GAME_NOT_FOUND', 'Variant was not found');

    api.thenMatches('GAME_NOT_FOUND', 'Variant was not found', []);
  });
});
