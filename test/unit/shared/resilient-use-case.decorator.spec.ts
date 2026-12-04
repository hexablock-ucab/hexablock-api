import { ResilientUseCaseTestApi } from '../../support/resilient-use-case.test-api';

describe('ResilientUseCaseDecorator', () => {
  it('should_return_result_when_use_case_succeeds_on_first_attempt', async () => {
    const api = ResilientUseCaseTestApi.create().givenInnerSucceedsWith('saved');

    await api.whenExecuted();

    api.thenSucceededWith('saved', 1);
  });

  it('should_rethrow_domain_error_without_retrying_when_business_rule_fails', async () => {
    const api = ResilientUseCaseTestApi.create()
      .givenInnerFailsWithDomainError('LEVEL_VERSION_NOT_GREATER', 'Version must increase')
      .givenMaxAttempts(3)
      .givenRetriesOnTransientErrors();

    await api.whenExecuted();

    api.thenFailedWithDomainError('LEVEL_VERSION_NOT_GREATER', 'Version must increase', 1);
  });

  it('should_succeed_when_transient_failure_recovers_within_retry_limit', async () => {
    const api = ResilientUseCaseTestApi.create()
      .givenInnerFailsTransientlyThenSucceeds(2, 'recovered')
      .givenMaxAttempts(3)
      .givenRetriesOnTransientErrors();

    await api.whenExecuted();

    api.thenSucceededWith('recovered', 3);
  });

  it('should_translate_error_when_transient_failure_exhausts_retry_limit', async () => {
    const api = ResilientUseCaseTestApi.create()
      .givenInnerAlwaysFailsTransiently('Deadlock detected on pool')
      .givenMaxAttempts(3)
      .givenRetriesOnTransientErrors()
      .givenErrorTranslatorReturning('SERVICE_UNAVAILABLE', 'Database temporarily unavailable');

    await api.whenExecuted();

    api.thenFailedWithDomainError('SERVICE_UNAVAILABLE', 'Database temporarily unavailable', 3);
  });

  it('should_translate_error_without_retrying_when_failure_is_not_retryable', async () => {
    const api = ResilientUseCaseTestApi.create()
      .givenInnerFailsWithUnexpectedError('Unique constraint violation')
      .givenMaxAttempts(3)
      .givenRetriesOnTransientErrors()
      .givenErrorTranslatorReturning('CONFLICT', 'Resource already exists');

    await api.whenExecuted();

    api.thenFailedWithDomainError('CONFLICT', 'Resource already exists', 1);
  });

  it('should_throw_generic_internal_error_without_leaking_details_when_no_translator_is_provided', async () => {
    const api = ResilientUseCaseTestApi.create().givenInnerFailsWithUnexpectedError(
      'postgres://internal-host/secret-detail',
    );

    await api.whenExecuted();

    api.thenFailedWithGenericInternalError('internal-host', 1);
  });

  it('should_throw_generic_internal_error_when_translator_returns_undefined', async () => {
    const api = ResilientUseCaseTestApi.create()
      .givenInnerFailsWithUnexpectedError('Raw driver stack trace')
      .givenErrorTranslatorReturningUndefined();

    await api.whenExecuted();

    api.thenFailedWithGenericInternalError('Raw driver', 1);
  });

  it('should_reject_invalid_configuration_when_max_attempts_is_less_than_one', async () => {
    const api = ResilientUseCaseTestApi.create().givenMaxAttempts(0);

    await api.whenExecuted();

    api.thenFailedWithRangeError();
  });
});
