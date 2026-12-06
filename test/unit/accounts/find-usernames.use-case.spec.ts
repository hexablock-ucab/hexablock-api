import { FindUsernamesUseCaseTestApi } from '../../support/accounts/find-usernames-use-case.test-api';

describe('FindUsernamesUseCase', () => {
  it('should_return_display_usernames_indexed_by_user_id_when_accounts_exist', async () => {
    const firstId = '550e8400-e29b-41d4-a716-446655440000';
    const secondId = '660e8400-e29b-41d4-a716-446655440001';
    const api = FindUsernamesUseCaseTestApi.create()
      .givenExistingAccount({ userId: firstId, email: 'a@example.com', username: 'Hexa_Master' })
      .givenExistingAccount({ userId: secondId, email: 'b@example.com', username: 'PuzzlePro' });

    await api.whenFindingUsernamesFor([firstId, secondId]);

    api.thenResolvedUsernamesMatch([
      [firstId, 'Hexa_Master'],
      [secondId, 'PuzzlePro'],
    ]);
  });

  it('should_deduplicate_ids_and_omit_missing_users_when_querying_batch', async () => {
    const existingId = '550e8400-e29b-41d4-a716-446655440000';
    const missingId = '770e8400-e29b-41d4-a716-446655440002';
    const api = FindUsernamesUseCaseTestApi.create().givenExistingAccount({
      userId: existingId,
      email: 'a@example.com',
      username: 'Hexa_Master',
    });

    await api.whenFindingUsernamesFor([existingId, existingId, missingId]);

    api.thenResolvedUsernamesMatch([[existingId, 'Hexa_Master']]);
  });

  it('should_return_empty_map_when_user_id_list_is_empty', async () => {
    const api = FindUsernamesUseCaseTestApi.create().givenExistingAccount({
      userId: '550e8400-e29b-41d4-a716-446655440000',
      email: 'a@example.com',
      username: 'Hexa_Master',
    });

    await api.whenFindingUsernamesFor([]);

    api.thenResolvedUsernamesMatch([]);
  });
});
