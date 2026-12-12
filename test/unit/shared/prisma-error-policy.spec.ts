import { PrismaErrorPolicyTestApi } from '../../support/prisma-error-policy.test-api';

describe('PrismaErrorPolicy', () => {
  it('should_retry_and_report_service_unavailable_when_the_database_cannot_be_reached', () => {
    const api = PrismaErrorPolicyTestApi.create().givenRequestError('P1001');

    api.whenClassifying();

    api.thenItIsTransientAndBecomesServiceUnavailable();
  });

  it('should_retry_and_report_service_unavailable_when_a_transaction_conflicts', () => {
    const api = PrismaErrorPolicyTestApi.create().givenRequestError('P2034');

    api.whenClassifying();

    api.thenItIsTransientAndBecomesServiceUnavailable();
  });

  it('should_retry_and_report_service_unavailable_when_the_client_cannot_initialize', () => {
    const api = PrismaErrorPolicyTestApi.create().givenInitializationError();

    api.whenClassifying();

    api.thenItIsTransientAndBecomesServiceUnavailable();
  });

  it('should_leave_the_error_alone_when_a_unique_constraint_is_violated', () => {
    const api = PrismaErrorPolicyTestApi.create().givenRequestError('P2002');

    api.whenClassifying();

    api.thenItIsLeftAlone();
  });

  it('should_leave_the_error_alone_when_it_does_not_come_from_prisma', () => {
    const api = PrismaErrorPolicyTestApi.create().givenUnrelatedError();

    api.whenClassifying();

    api.thenItIsLeftAlone();
  });
});
