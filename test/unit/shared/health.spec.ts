import { HealthTestApi } from '../../support/health.test-api';

describe('Health check', () => {
  it('should_report_ok_status_when_service_is_running', async () => {
    const api = HealthTestApi.create().givenRunningService();

    await api.whenHealthIsChecked();

    api.thenStatusIsOk();
  });

  it('should_parse_ok_status_when_raw_value_is_ok', () => {
    const api = HealthTestApi.create();

    api.whenStatusIsParsedFrom('ok');

    api.thenStatusIsOk();
  });

  it('should_reject_unknown_status_when_raw_value_is_invalid', () => {
    const api = HealthTestApi.create();

    api.whenStatusIsParsedFrom('degraded');

    api.thenValidationErrorIsRaisedWithCode('VALIDATION_ERROR');
  });
});
