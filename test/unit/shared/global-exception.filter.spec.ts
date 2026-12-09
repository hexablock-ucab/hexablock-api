import { GlobalExceptionFilterTestApi } from '../../support/global-exception-filter.test-api';

// HTTP e2e tests cover domain and framework exception mappings; this unit test keeps only the
// unhandled-error 500 fallback because e2e routes cannot reliably trigger an unexpected exception
// to verify that internal error details are hidden from the response body.
describe('GlobalExceptionFilter', () => {
  const activeApis: GlobalExceptionFilterTestApi[] = [];

  afterEach(() => {
    while (activeApis.length > 0) {
      activeApis.pop()?.cleanup();
    }
  });

  it('should_return_500_without_internal_details_when_unexpected_error_is_thrown', () => {
    const api = GlobalExceptionFilterTestApi.create().givenSpyOnLoggerError();
    activeApis.push(api);
    const error = new Error('Unexpected database timeout');

    api.whenExceptionIsCaught(error);

    api.thenResponseIs(500, 'INTERNAL_ERROR', 'An unexpected error occurred');
    api.thenResponseDoesNotExpose('Unexpected database timeout');
    api.thenLoggerErrorWasCalledWith('Unhandled exception');
  });
});
