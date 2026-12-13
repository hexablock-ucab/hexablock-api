import { NotFoundException, PayloadTooLargeException } from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import { GlobalExceptionFilterTestApi } from '../../support/global-exception-filter.test-api';

describe('GlobalExceptionFilter', () => {
  const activeApis: GlobalExceptionFilterTestApi[] = [];

  afterEach(() => {
    while (activeApis.length > 0) {
      activeApis.pop()?.cleanup();
    }
  });

  it('should_return_503_when_domain_error_is_service_unavailable', () => {
    const api = GlobalExceptionFilterTestApi.create();
    activeApis.push(api);
    const error = api.domainError('SERVICE_UNAVAILABLE', 'Database connection unavailable');

    api.whenExceptionIsCaught(error);

    api.thenResponseIs(503, 'SERVICE_UNAVAILABLE', 'Database connection unavailable');
  });

  it('should_return_400_when_domain_error_is_game_has_no_levels', () => {
    const api = GlobalExceptionFilterTestApi.create();
    activeApis.push(api);
    const error = api.domainError('GAME_HAS_NO_LEVELS', 'Endless variant has no levels');

    api.whenExceptionIsCaught(error);

    api.thenResponseIs(400, 'GAME_HAS_NO_LEVELS', 'Endless variant has no levels');
  });

  it('should_return_500_and_log_error_when_unexpected_error_is_thrown', () => {
    const api = GlobalExceptionFilterTestApi.create().givenSpyOnLoggerError();
    activeApis.push(api);
    const error = new Error('Unexpected database timeout');

    api.whenExceptionIsCaught(error);

    api.thenResponseIs(500, 'INTERNAL_ERROR', 'An unexpected error occurred');
    api.thenLoggerErrorWasCalledWith('Unhandled exception');
  });

  it('should_return_404_not_found_when_not_found_exception_is_thrown', () => {
    const api = GlobalExceptionFilterTestApi.create();
    activeApis.push(api);
    const error = new NotFoundException('Cannot GET /api/v1/missing');

    api.whenExceptionIsCaught(error);

    api.thenResponseIs(404, 'NOT_FOUND', 'Cannot GET /api/v1/missing');
  });

  it('should_return_500_when_domain_error_is_internal_error', () => {
    const api = GlobalExceptionFilterTestApi.create();
    activeApis.push(api);
    const error = api.domainError('INTERNAL_ERROR', 'An unexpected error occurred');

    api.whenExceptionIsCaught(error);

    api.thenResponseIs(500, 'INTERNAL_ERROR', 'An unexpected error occurred');
  });

  it('should_return_413_payload_too_large_with_a_fixed_message_when_the_body_is_too_big', () => {
    const api = GlobalExceptionFilterTestApi.create();
    activeApis.push(api);

    api.whenExceptionIsCaught(new PayloadTooLargeException('request entity too large'));

    api.thenResponseIs(413, 'PAYLOAD_TOO_LARGE', 'Request body is too large');
  });

  it('should_return_429_too_many_requests_with_a_fixed_message_when_the_throttler_rejects_a_call', () => {
    const api = GlobalExceptionFilterTestApi.create();
    activeApis.push(api);

    api.whenExceptionIsCaught(new ThrottlerException());

    api.thenResponseIs(429, 'TOO_MANY_REQUESTS', 'Too many requests, try again later');
  });

  it('should_return_500_and_log_error_when_domain_error_code_is_unknown', () => {
    const api = GlobalExceptionFilterTestApi.create().givenSpyOnLoggerError();
    activeApis.push(api);
    const error = api.domainError('SOMETHING_NEW', 'A rule nobody mapped');

    api.whenExceptionIsCaught(error);

    api.thenResponseIs(500, 'INTERNAL_ERROR', 'An unexpected error occurred');
    api.thenLoggerErrorWasCalledWith(
      'Domain error with a code that has no HTTP status: SOMETHING_NEW',
    );
  });

  it('should_only_return_codes_of_the_contract_when_any_mapped_failure_is_caught', () => {
    const api = GlobalExceptionFilterTestApi.create().givenSpyOnLoggerError();
    activeApis.push(api);

    api.whenEveryMappedFailureIsCaught();

    api.thenEveryReturnedCodeBelongsToTheContract();
  });
});
