import { Timestamp } from '../../../src/shared/domain';
import { LevelMother } from '../../support/levels/level.mother';
import { SharedValueObjectsTestApi } from '../../support/shared-value-objects.test-api';

describe('Shared domain value objects', () => {
  describe('GameId', () => {
    it('should_accept_valid_lowercase_slug_when_creating_game_id', () => {
      const api = SharedValueObjectsTestApi.create();

      api.whenCreatingGameId('hexa-fit');

      api.thenGameIdEquals('hexa-fit');
    });

    it('should_restore_persisted_slug_when_restoring_game_id', () => {
      const api = SharedValueObjectsTestApi.create();

      api.whenRestoringGameId('hexa-sort');

      api.thenGameIdEquals('hexa-sort');
    });

    it('should_reject_uppercase_or_short_slug_when_creating_game_id', () => {
      const api = SharedValueObjectsTestApi.create();

      api.whenCreatingGameId('Hexa_Fit');

      api.thenFailedWithValidationError('gameId');
    });
  });

  describe('LevelId', () => {
    it('should_accept_valid_level_identifier_when_creating_level_id', () => {
      const api = SharedValueObjectsTestApi.create();

      api.whenCreatingLevelId('hexa-fit-001');

      api.thenLevelIdEquals('hexa-fit-001');
    });

    it('should_restore_persisted_identifier_when_restoring_level_id', () => {
      const api = SharedValueObjectsTestApi.create();

      api.whenRestoringLevelId('hexa-sort-010');

      api.thenLevelIdEquals('hexa-sort-010');
    });

    it('should_reject_identifier_without_three_digit_suffix_when_creating_level_id', () => {
      const api = SharedValueObjectsTestApi.create();

      api.whenCreatingLevelId('hexa-fit-1');

      api.thenFailedWithValidationError('levelId');
    });

    it('should_reject_identifier_exceeding_max_length_when_creating_level_id', () => {
      const api = SharedValueObjectsTestApi.create();

      api.whenCreatingLevelId(`${'a'.repeat(62)}-001`);

      api.thenFailedWithValidationError('levelId');
    });
  });

  describe('ProgressMode', () => {
    it('should_identify_endless_mode_when_created_as_endless', () => {
      const api = SharedValueObjectsTestApi.create();

      api.whenCreatingProgressMode('ENDLESS');

      api.thenProgressModeIs('ENDLESS', false);
    });

    it('should_identify_level_based_mode_when_restored_as_levels', () => {
      const api = SharedValueObjectsTestApi.create();

      api.whenRestoringProgressMode('LEVELS');

      api.thenProgressModeIs('LEVELS', true);
    });

    it('should_reject_unknown_mode_when_creating_progress_mode', () => {
      const api = SharedValueObjectsTestApi.create();

      api.whenCreatingProgressMode('TIMED');

      api.thenFailedWithValidationError('progressMode');
    });
  });

  describe('Timestamp', () => {
    it('should_parse_iso_utc_instant_and_compare_order_when_created_from_iso_string', () => {
      const api = SharedValueObjectsTestApi.create();

      api.whenCreatingTimestampFromIso('2026-12-03T12:00:00.000Z');

      api.thenTimestampIsoIs('2026-12-03T12:00:00.000Z');
      api.thenTimestampOrdersCorrectly('2026-12-03T11:59:59.000Z', '2026-12-03T12:00:00.000Z');
    });

    it('should_create_from_date_and_epoch_when_valid_values_are_provided', () => {
      const api = SharedValueObjectsTestApi.create();

      api.whenCreatingTimestampFromDate(new Date('2026-12-03T12:30:00.000Z'));

      api.thenTimestampIsoIs('2026-12-03T12:30:00.000Z');
    });

    it('should_create_from_epoch_milliseconds_when_finite_number_is_provided', () => {
      const api = SharedValueObjectsTestApi.create();

      api.whenCreatingTimestampFromEpoch(Date.parse('2026-12-03T12:45:00.000Z'));

      api.thenTimestampIsoIs('2026-12-03T12:45:00.000Z');
    });

    it('should_restore_from_date_or_iso_when_restoring_timestamp', () => {
      const api = SharedValueObjectsTestApi.create();

      api.whenRestoringTimestamp('2026-12-03T13:00:00.000Z');

      api.thenTimestampIsoIs('2026-12-03T13:00:00.000Z');
    });

    it('should_advance_instant_by_seconds_when_plus_seconds_is_applied', () => {
      const api = SharedValueObjectsTestApi.create();

      api.whenAdvancingTimestamp('2026-12-03T12:00:00.000Z', 300);

      api.thenTimestampIsoIs('2026-12-03T12:05:00.000Z');
    });

    it('should_reject_malformed_iso_string_when_creating_timestamp', () => {
      const api = SharedValueObjectsTestApi.create();

      api.whenCreatingTimestampFromIso('not-a-timestamp');

      api.thenFailedWithValidationError('timestamp');
    });

    it('should_reject_impossible_calendar_date_when_creating_timestamp', () => {
      const api = SharedValueObjectsTestApi.create();

      api.whenCreatingTimestampFromIso('2026-02-30T12:00:00.000Z');

      api.thenFailedWithValidationError('timestamp');
    });

    it('should_reject_invalid_date_instance_when_creating_timestamp', () => {
      const api = SharedValueObjectsTestApi.create();

      api.whenCreatingTimestampFromDate(new Date('invalid'));

      api.thenFailedWithValidationError('timestamp');
    });

    it('should_reject_non_finite_epoch_or_offset_when_creating_or_advancing_timestamp', () => {
      const api = SharedValueObjectsTestApi.create();

      api.whenCreatingTimestampFromEpoch(Number.NaN);

      api.thenFailedWithValidationError('timestamp');
    });

    it('should_reject_non_finite_seconds_offset_when_advancing_timestamp', () => {
      const api = SharedValueObjectsTestApi.create();

      api.whenAdvancingTimestamp('2026-12-03T12:00:00.000Z', Number.POSITIVE_INFINITY);

      api.thenFailedWithValidationError('seconds');
    });
  });

  describe('VariantStatsConfig', () => {
    it('should_create_and_match_equal_config_when_valid_variant_rules_are_provided', () => {
      const raw = LevelMother.hexaSortStatsConfigProps();
      const api = SharedValueObjectsTestApi.create();

      api.whenCreatingStatsConfig(raw);

      api.thenStatsConfigMatches(raw);
    });

    it('should_accept_valid_stats_map_when_all_required_keys_are_within_bounds', () => {
      const api = SharedValueObjectsTestApi.create().givenStatsConfig(
        LevelMother.hexaFitStatsConfigProps(),
      );

      api.whenValidatingStats(
        new Map([
          ['stars', 3],
          ['moves', 4],
          ['seconds', 22],
        ]),
      );

      api.thenSucceeded();
    });

    it('should_reject_empty_stats_when_validating_stats', () => {
      const api = SharedValueObjectsTestApi.create().givenStatsConfig(
        LevelMother.hexaFitStatsConfigProps(),
      );

      api.whenValidatingStats({});

      api.thenFailedWithValidationError('stats');
    });

    it('should_reject_unknown_stat_key_when_validating_stats', () => {
      const api = SharedValueObjectsTestApi.create().givenStatsConfig(
        LevelMother.hexaFitStatsConfigProps(),
      );

      api.whenValidatingStats({ stars: 3, moves: 4, seconds: 20, score: 100 });

      api.thenFailedWithValidationError('stats.score');
    });

    it('should_reject_missing_required_stat_when_validating_stats', () => {
      const api = SharedValueObjectsTestApi.create().givenStatsConfig(
        LevelMother.hexaFitStatsConfigProps(),
      );

      api.whenValidatingStats({ stars: 3, moves: 4 });

      api.thenFailedWithValidationError('stats.seconds');
    });

    it('should_reject_stat_below_min_or_above_max_when_validating_stats', () => {
      const api = SharedValueObjectsTestApi.create().givenStatsConfig(
        LevelMother.hexaFitStatsConfigProps(),
      );

      api.whenValidatingStats({ stars: 4, moves: 4, seconds: 20 });

      api.thenFailedWithValidationError('stats.stars');
    });

    it('should_reject_stat_below_minimum_when_validating_stats', () => {
      const api = SharedValueObjectsTestApi.create().givenStatsConfig(
        LevelMother.hexaFitStatsConfigProps(),
      );

      api.whenValidatingStats({ stars: 3, moves: 0, seconds: 20 });

      api.thenFailedWithValidationError('stats.moves');
    });

    it('should_reject_non_integer_stat_value_when_validating_stats', () => {
      const api = SharedValueObjectsTestApi.create().givenStatsConfig(
        LevelMother.endlessStatsConfigProps(),
      );

      api.whenValidatingStats({ score: 12.5 });

      api.thenFailedWithValidationError('stats.score');
    });

    it('should_accept_max_32bit_integer_stat_value_when_no_custom_max_is_configured', () => {
      const api = SharedValueObjectsTestApi.create().givenStatsConfig(
        LevelMother.endlessStatsConfigProps(),
      );

      api.whenValidatingStats({ score: 2_147_483_647 });

      api.thenSucceeded();
    });

    it('should_reject_stat_value_exceeding_32bit_integer_max_when_validating_stats', () => {
      const api = SharedValueObjectsTestApi.create().givenStatsConfig(
        LevelMother.endlessStatsConfigProps(),
      );

      api.whenValidatingStats({ score: 2_147_483_648 });

      api.thenFailedWithValidationError('stats.score');
    });

    it('should_rank_higher_stars_and_earlier_achieved_at_ahead_when_comparing_results', () => {
      const api = SharedValueObjectsTestApi.create().givenStatsConfig(
        LevelMother.hexaSortStatsConfigProps(),
      );
      const t1 = Timestamp.fromIsoString('2026-12-03T10:00:00.000Z');
      const t2 = Timestamp.fromIsoString('2026-12-03T11:00:00.000Z');

      api.whenComparingResults(
        { stats: { stars: 3, moves: 10 }, achievedAt: t1 },
        { stats: { stars: 3, moves: 10 }, achievedAt: t2 },
      );

      api.thenFirstResultRankedAhead();
    });

    it('should_tie_on_informative_score_for_leaderboard_when_merge_tie_breakers_are_excluded', () => {
      const api = SharedValueObjectsTestApi.create().givenStatsConfig(
        LevelMother.hexaSortStatsConfigProps(),
      );
      const sameTime = Timestamp.fromIsoString('2026-12-03T10:00:00.000Z');

      api.whenComparingResults(
        { stats: { stars: 3, moves: 10, score: 200 }, achievedAt: sameTime },
        { stats: { stars: 3, moves: 10, score: 100 }, achievedAt: sameTime },
        false,
      );

      api.thenResultsTied();
    });

    it('should_break_ties_by_merge_tie_breaker_and_prefer_present_score_when_merging', () => {
      const api = SharedValueObjectsTestApi.create().givenStatsConfig(
        LevelMother.hexaSortStatsConfigProps(),
      );
      const sameTime = Timestamp.fromIsoString('2026-12-03T10:00:00.000Z');

      api.whenComparingResults(
        { stats: { stars: 3, moves: 10 }, achievedAt: sameTime },
        { stats: { stars: 3, moves: 10, score: 150 }, achievedAt: sameTime },
        true,
      );

      api.thenSecondResultRankedAhead();
    });

    it('should_reject_config_with_unknown_ranking_key_when_creating_stats_config', () => {
      const api = SharedValueObjectsTestApi.create();

      api.whenCreatingStatsConfig({
        allowedStats: { score: { required: true, min: 0 } },
        rankingOrder: [{ key: 'stars', direction: 'DESC' }],
        mergeTieBreakers: [],
      });

      api.thenFailedWithValidationError('statsConfig.rankingOrder[0].key');
    });

    it('should_reject_config_with_invalid_direction_or_bounds_when_creating_stats_config', () => {
      const api = SharedValueObjectsTestApi.create();

      api.whenCreatingStatsConfig({
        allowedStats: { stars: { required: true, min: 3, max: 1 } },
        rankingOrder: [{ key: 'stars', direction: 'DESC' }],
        mergeTieBreakers: [],
      });

      api.thenFailedWithValidationError('statsConfig.allowedStats.stars.max');
    });

    it('should_reject_non_object_or_empty_allowed_stats_when_creating_stats_config', () => {
      const api = SharedValueObjectsTestApi.create();

      api.whenCreatingStatsConfig({
        allowedStats: {},
        rankingOrder: [{ key: 'score', direction: 'DESC' }],
        mergeTieBreakers: [],
      });

      api.thenFailedWithValidationError('statsConfig.allowedStats');
    });

    it('should_rank_lower_moves_ahead_and_compare_map_inputs_when_comparing_results', () => {
      const api = SharedValueObjectsTestApi.create().givenStatsConfig(
        LevelMother.hexaFitStatsConfigProps(),
      );
      const t1 = Timestamp.fromIsoString('2026-12-03T10:00:00.000Z');
      const t2 = Timestamp.fromIsoString('2026-12-03T09:00:00.000Z');

      api.whenComparingResults(
        {
          stats: new Map([
            ['stars', 3],
            ['moves', 4],
            ['seconds', 25],
          ]),
          achievedAt: t1,
        },
        {
          stats: new Map([
            ['stars', 3],
            ['moves', 6],
            ['seconds', 20],
          ]),
          achievedAt: t2,
        },
      );

      api.thenFirstResultRankedAhead();
    });

    it('should_prefer_earlier_achieved_at_when_primary_stats_are_equal_in_reverse_order', () => {
      const api = SharedValueObjectsTestApi.create().givenStatsConfig(
        LevelMother.endlessStatsConfigProps(),
      );
      const earlier = Timestamp.fromIsoString('2026-12-03T09:00:00.000Z');
      const later = Timestamp.fromIsoString('2026-12-03T10:00:00.000Z');

      api.whenComparingResults(
        { stats: { score: 500 }, achievedAt: later },
        { stats: { score: 500 }, achievedAt: earlier },
      );

      api.thenSecondResultRankedAhead();
    });

    it('should_reject_reserved_levels_completed_key_in_allowed_stats_when_creating_stats_config', () => {
      const api = SharedValueObjectsTestApi.create();

      api.whenCreatingStatsConfig({
        allowedStats: { levelsCompleted: { required: true, min: 0 } },
        rankingOrder: [{ key: 'levelsCompleted', direction: 'DESC' }],
        mergeTieBreakers: [],
      });

      api.thenFailedWithValidationError('statsConfig.allowedStats.levelsCompleted');
    });

    it('should_reject_empty_ranking_order_when_creating_stats_config', () => {
      const api = SharedValueObjectsTestApi.create();

      api.whenCreatingStatsConfig({
        allowedStats: { score: { required: true, min: 0 } },
        rankingOrder: [],
        mergeTieBreakers: [],
      });

      api.thenFailedWithValidationError('statsConfig.rankingOrder');
    });

    it('should_reject_invalid_ranking_direction_when_creating_stats_config', () => {
      const api = SharedValueObjectsTestApi.create();

      api.whenCreatingStatsConfig({
        allowedStats: { score: { required: true, min: 0 } },
        rankingOrder: [{ key: 'score', direction: 'UP' }],
        mergeTieBreakers: [],
      });

      api.thenFailedWithValidationError('statsConfig.rankingOrder[0].direction');
    });
  });
});
