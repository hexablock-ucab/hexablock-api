import { HealthEndpointTestApi } from '../support/health-endpoint.test-api';

describe('Health and OpenAPI endpoints (e2e)', () => {
  const FIXED_TIME = '2026-12-01T12:00:00.000Z';
  const activeApis: HealthEndpointTestApi[] = [];

  afterEach(async () => {
    while (activeApis.length > 0) {
      const api = activeApis.pop();
      if (api) {
        await api.close();
      }
    }
  });

  it('should_return_ok_envelope_when_health_endpoint_is_requested', async () => {
    const api = await HealthEndpointTestApi.create().givenFixedClock(FIXED_TIME).start();
    activeApis.push(api);

    await api.whenGetRequestIsSentTo('/api/v1/health');

    api.thenHealthEnvelopeIsOk(FIXED_TIME);
  });

  it('should_return_ready_envelope_when_database_is_reachable', async () => {
    const api = await HealthEndpointTestApi.create()
      .givenFixedClock(FIXED_TIME)
      .givenReachableDatabase()
      .start();
    activeApis.push(api);

    await api.whenGetRequestIsSentTo('/api/v1/health/ready');

    api.thenReadinessEnvelopeIsReady(FIXED_TIME);
  });

  it('should_return_503_service_unavailable_when_database_is_unreachable', async () => {
    const api = await HealthEndpointTestApi.create()
      .givenFixedClock(FIXED_TIME)
      .givenUnreachableDatabase()
      .start();
    activeApis.push(api);

    await api.whenGetRequestIsSentTo('/api/v1/health/ready');

    api.thenServiceUnavailableEnvelopeIsReturned(FIXED_TIME);
  });

  it('should_serve_swagger_ui_when_docs_endpoint_is_requested', async () => {
    const api = await HealthEndpointTestApi.create().givenFixedClock(FIXED_TIME).start();
    activeApis.push(api);

    await api.whenGetRequestIsSentTo('/api/docs');

    api.thenSwaggerUiIsServed();
  });

  it('should_serve_contract_first_openapi_spec_when_docs_json_is_requested', async () => {
    const api = await HealthEndpointTestApi.create().givenFixedClock(FIXED_TIME).start();
    activeApis.push(api);

    await api.whenGetRequestIsSentTo('/api/docs-json');

    api.thenOpenApiDocumentContainsContractPaths([
      '/health',
      '/health/ready',
      '/auth/register',
      '/levels',
    ]);
  });

  it('should_return_error_envelope_when_route_does_not_exist', async () => {
    const api = await HealthEndpointTestApi.create().givenFixedClock(FIXED_TIME).start();
    activeApis.push(api);

    await api.whenGetRequestIsSentTo('/api/v1/unknown-route');

    api.thenNotFoundErrorEnvelopeIsReturned(FIXED_TIME);
  });
});
