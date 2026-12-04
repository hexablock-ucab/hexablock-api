import { HealthControllerTestApi } from '../../support/health-controller.test-api';

describe('HealthController', () => {
  it('should_return_ok_status_when_liveness_is_checked', () => {
    const api = HealthControllerTestApi.create();

    api.whenLivenessIsChecked();

    api.thenLivenessIsOk();
  });

  it('should_return_ready_and_database_up_when_database_is_healthy', async () => {
    const api = HealthControllerTestApi.create().givenDatabaseIsHealthy();

    await api.whenReadinessIsChecked();

    api.thenReadinessIsReady();
  });

  it('should_throw_service_unavailable_error_when_database_is_unhealthy', async () => {
    const api = HealthControllerTestApi.create().givenDatabaseIsUnhealthy();

    await api.whenReadinessIsChecked();

    api.thenServiceUnavailableErrorWasThrown();
  });
});
