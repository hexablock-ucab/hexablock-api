import {
  AuthenticatedCommand,
  AuthorizingUseCaseTestApi,
  CustomActorCommand,
} from '../../support/authorizing-use-case.test-api';

describe('AuthorizingUseCaseDecorator', () => {
  it('should_execute_use_case_when_actor_has_an_allowed_role', async () => {
    const api = AuthorizingUseCaseTestApi.create()
      .givenAllowedRoles(['ADMIN'])
      .givenInnerReturns('level-updated');

    await api.whenExecutedWith({
      actor: { userId: 'user-1', role: 'ADMIN' },
      resourceId: 'sample-001',
    });

    api.thenOutputIs('level-updated');
  });

  it('should_execute_use_case_when_custom_actor_extractor_returns_an_allowed_role', async () => {
    const api = AuthorizingUseCaseTestApi.create<CustomActorCommand>()
      .givenAllowedRoles(['PLAYER', 'ADMIN'])
      .givenCustomActorExtractor((input) => input.caller)
      .givenInnerReturns('progress-synced');

    await api.whenExecutedWith({
      caller: { userId: 'user-2', role: 'PLAYER' },
      resourceId: 'sample-game',
    });

    api.thenOutputIs('progress-synced');
  });

  it('should_reject_with_unauthorized_when_actor_is_missing', async () => {
    const api = AuthorizingUseCaseTestApi.create().givenAllowedRoles(['ADMIN']);

    await api.whenExecutedWith({ resourceId: 'sample-001' });

    api.thenRejectedWithUnauthorized();
  });

  it('should_reject_with_unauthorized_when_authenticated_input_arrives_without_actor', async () => {
    const api = AuthorizingUseCaseTestApi.create<AuthenticatedCommand>().givenAllowedRoles([
      'PLAYER',
    ]);

    await api.whenExecutedWithoutActor({ resourceId: 'sample-001' });

    api.thenRejectedWithUnauthorized();
  });

  it('should_reject_with_unauthorized_when_actor_is_null', async () => {
    const api = AuthorizingUseCaseTestApi.create().givenAllowedRoles(['ADMIN']);

    await api.whenExecutedWith({ actor: null, resourceId: 'sample-001' });

    api.thenRejectedWithUnauthorized();
  });

  it('should_reject_with_unauthorized_when_input_is_not_an_object', async () => {
    const api = AuthorizingUseCaseTestApi.create<string>().givenAllowedRoles(['ADMIN']);

    await api.whenExecutedWith('anonymous-request');

    api.thenRejectedWithUnauthorized();
  });

  it('should_reject_with_unauthorized_when_actor_has_blank_identity', async () => {
    const api = AuthorizingUseCaseTestApi.create().givenAllowedRoles(['ADMIN']);

    await api.whenExecutedWith({
      actor: { userId: '   ', role: 'ADMIN' },
      resourceId: 'sample-001',
    });

    api.thenRejectedWithUnauthorized();
  });

  it('should_reject_with_unauthorized_when_actor_shape_is_malformed', async () => {
    const api = AuthorizingUseCaseTestApi.create<Record<string, unknown>>().givenAllowedRoles([
      'ADMIN',
    ]);

    await api.whenExecutedWith({ actor: { userId: 123 } });

    api.thenRejectedWithUnauthorized();
  });

  it('should_reject_with_forbidden_when_actor_role_is_not_allowed', async () => {
    const api = AuthorizingUseCaseTestApi.create().givenAllowedRoles(['ADMIN']);

    await api.whenExecutedWith({
      actor: { userId: 'user-3', role: 'PLAYER' },
      resourceId: 'sample-001',
    });

    api.thenRejectedWithForbidden();
  });

  it('should_reject_with_forbidden_when_allowed_roles_list_is_empty', async () => {
    const api = AuthorizingUseCaseTestApi.create().givenAllowedRoles([]);

    await api.whenExecutedWith({
      actor: { userId: 'user-4', role: 'ADMIN' },
      resourceId: 'sample-001',
    });

    api.thenRejectedWithForbidden();
  });
});
