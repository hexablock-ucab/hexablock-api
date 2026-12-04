import { ServiceUnavailableErrorTestApi } from '../../support/service-unavailable-error.test-api';

describe('ServiceUnavailableError', () => {
  it('should_set_service_unavailable_code_and_default_message_when_created_without_arguments', () => {
    const api = ServiceUnavailableErrorTestApi.create();

    api.whenCreatedWithDefaultMessage();

    api.thenMatches('SERVICE_UNAVAILABLE', 'Database connection unavailable');
  });

  it('should_preserve_custom_message_when_created_with_message', () => {
    const api = ServiceUnavailableErrorTestApi.create();

    api.whenCreatedWithMessage('Readiness probe timed out');

    api.thenMatches('SERVICE_UNAVAILABLE', 'Readiness probe timed out');
  });
});
