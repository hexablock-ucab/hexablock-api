import { DecoratedUseCaseTestApi } from '../../support/decorated-use-case.test-api';

describe('decorateUseCase', () => {
  it('should_apply_logging_resilience_and_authorization_in_order_when_request_is_authorized_and_recovers', async () => {
    const api = DecoratedUseCaseTestApi.create()
      .givenUseCaseName('CreateLevelUseCase')
      .givenAllowedRoles(['ADMIN'])
      .givenMaxAttempts(2)
      .givenTransientFailureThenSuccess('level-created');

    await api.whenExecutedWith({
      actor: { userId: 'admin-1', role: 'ADMIN' },
      gameId: 'sample-game',
      accessToken: 'synthetic-bearer-jwt',
    });

    api.thenSucceededWith('level-created', 2, 15);
    api.thenAccessTokenWasRedacted('synthetic-bearer-jwt');
  });

  it('should_log_unauthorized_without_retrying_when_composed_use_case_receives_no_actor', async () => {
    const api = DecoratedUseCaseTestApi.create()
      .givenUseCaseName('CreateLevelUseCase')
      .givenAllowedRoles(['ADMIN'])
      .givenMaxAttempts(3);

    await api.whenExecutedWith({
      gameId: 'sample-game',
    });

    api.thenFailedWithCodeAndLogged('UNAUTHORIZED', 0, 15);
  });

  it('should_log_forbidden_without_retrying_when_composed_use_case_receives_disallowed_role', async () => {
    const api = DecoratedUseCaseTestApi.create()
      .givenUseCaseName('CreateLevelUseCase')
      .givenAllowedRoles(['ADMIN'])
      .givenMaxAttempts(3);

    await api.whenExecutedWith({
      actor: { userId: 'player-1', role: 'PLAYER' },
      gameId: 'sample-game',
    });

    api.thenFailedWithCodeAndLogged('FORBIDDEN', 0, 15);
  });

  it('should_log_translated_error_code_when_composed_use_case_exhausts_retries', async () => {
    const api = DecoratedUseCaseTestApi.create()
      .givenUseCaseName('CreateLevelUseCase')
      .givenAllowedRoles(['ADMIN'])
      .givenMaxAttempts(2)
      .givenPersistentTransientFailure();

    await api.whenExecutedWith({
      actor: { userId: 'admin-1', role: 'ADMIN' },
      gameId: 'sample-game',
    });

    api.thenFailedWithCodeAndLogged('SERVICE_UNAVAILABLE', 2, 15);
  });

  it('should_skip_authorization_when_composed_for_a_public_use_case', async () => {
    const api = DecoratedUseCaseTestApi.create()
      .givenUseCaseName('GetLeaderboardUseCase')
      .givenPublicUseCase()
      .givenImmediateSuccess('leaderboard-page');

    await api.whenExecutedWith({
      gameId: 'sample-game',
    });

    api.thenSucceededWith('leaderboard-page', 1, 15);
  });
});
