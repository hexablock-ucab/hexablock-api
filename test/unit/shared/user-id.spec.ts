import { UserIdTestApi } from '../../support/accounts/user-id.test-api';

describe('UserId', () => {
  it('should_normalize_valid_uuid_to_lowercase_when_created_with_uppercase_hex', () => {
    const api = UserIdTestApi.create();

    api.whenCreatedFrom('550E8400-E29B-41D4-A716-446655440000');

    api.thenValueIs('550e8400-e29b-41d4-a716-446655440000');
  });

  it('should_compare_equal_by_value_when_two_user_ids_share_the_same_uuid', () => {
    const api = UserIdTestApi.create().givenAnotherUserId('550e8400-e29b-41d4-a716-446655440000');

    api.whenCreatedFrom('550E8400-E29B-41D4-A716-446655440000');

    api.thenEqualsOtherIs(true);
    api.thenComparisonWithOtherIs(0);
  });

  it('should_order_ascending_by_uuid_when_comparing_distinct_user_ids', () => {
    const api = UserIdTestApi.create().givenAnotherUserId('660e8400-e29b-41d4-a716-446655440001');

    api.whenCreatedFrom('550e8400-e29b-41d4-a716-446655440000');

    api.thenEqualsOtherIs(false);
    api.thenComparisonWithOtherIs(-1);
  });

  it('should_return_positive_order_when_user_id_is_greater_than_other', () => {
    const api = UserIdTestApi.create().givenAnotherUserId('550e8400-e29b-41d4-a716-446655440000');

    api.whenCreatedFrom('660e8400-e29b-41d4-a716-446655440001');

    api.thenComparisonWithOtherIs(1);
  });

  it('should_reject_malformed_string_when_creating_user_id', () => {
    const api = UserIdTestApi.create();

    api.whenCreatedFrom('not-a-valid-uuid');

    api.thenValidationErrorWasThrownForField('userId');
  });

  it('should_reject_empty_string_when_creating_user_id', () => {
    const api = UserIdTestApi.create();

    api.whenCreatedFrom('');

    api.thenValidationErrorWasThrownForField('userId');
  });
});
