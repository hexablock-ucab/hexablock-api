import { NestUseCaseLoggerTestApi } from '../../support/nest-use-case-logger.test-api';

describe('NestUseCaseLogger', () => {
  const activeApis: NestUseCaseLoggerTestApi[] = [];

  afterEach(() => {
    while (activeApis.length > 0) {
      activeApis.pop()?.cleanup();
    }
  });

  it('should_log_structured_start_entry_when_use_case_is_called', () => {
    const api = NestUseCaseLoggerTestApi.create();
    activeApis.push(api);

    api.whenStartIsLogged({ useCase: 'SyncProgressUseCase', metadata: { gameId: 'sample-game' } });

    api.thenLoggedInfoPayload({
      event: 'use_case.started',
      useCase: 'SyncProgressUseCase',
      metadata: { gameId: 'sample-game' },
    });
  });

  it('should_log_structured_success_entry_when_use_case_succeeds', () => {
    const api = NestUseCaseLoggerTestApi.create();
    activeApis.push(api);

    api.whenSuccessIsLogged({
      useCase: 'SyncProgressUseCase',
      durationMs: 14,
      metadata: { gameId: 'sample-game' },
    });

    api.thenLoggedInfoPayload({
      event: 'use_case.succeeded',
      useCase: 'SyncProgressUseCase',
      durationMs: 14,
      metadata: { gameId: 'sample-game' },
    });
  });

  it('should_log_warning_when_use_case_fails_with_domain_error_code', () => {
    const api = NestUseCaseLoggerTestApi.create();
    activeApis.push(api);

    api.whenFailureIsLogged({
      useCase: 'CreateLevelUseCase',
      durationMs: 6,
      errorCode: 'FORBIDDEN',
    });

    api.thenLoggedWarningPayload({
      event: 'use_case.failed',
      useCase: 'CreateLevelUseCase',
      durationMs: 6,
      errorCode: 'FORBIDDEN',
    });
  });

  it('should_log_error_when_use_case_fails_with_internal_error_code', () => {
    const api = NestUseCaseLoggerTestApi.create();
    activeApis.push(api);

    api.whenFailureIsLogged({
      useCase: 'SyncProgressUseCase',
      durationMs: 52,
      errorCode: 'INTERNAL_ERROR',
      metadata: { gameId: 'sample-game' },
    });

    api.thenLoggedErrorPayload({
      event: 'use_case.failed',
      useCase: 'SyncProgressUseCase',
      durationMs: 52,
      errorCode: 'INTERNAL_ERROR',
      metadata: { gameId: 'sample-game' },
    });
  });
});
