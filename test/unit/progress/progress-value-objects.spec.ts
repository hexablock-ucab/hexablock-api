import { LevelId } from '../../../src/shared/domain';
import { ClockSkewTolerance, ResultStats } from '../../../src/modules/progress/domain';
import { ProgressDomainTestApi } from '../../support/progress/progress-domain.test-api';
import { ProgressMother } from '../../support/progress/progress.mother';

describe('Progress domain value objects', () => {
  it('should_create_result_stats_when_entries_satisfy_variant_stats_config', () => {
    const api = new ProgressDomainTestApi();
    const config = ProgressMother.fitStatsConfig();

    api.whenCreatingResultStats({ stars: 3, moves: 4, seconds: 22 }, config);

    api.thenResultStatsEquals({ moves: 4, seconds: 22, stars: 3 });
  });

  it('should_reject_result_stats_when_disallowed_or_out_of_range_key_is_provided', () => {
    const api = new ProgressDomainTestApi();
    const config = ProgressMother.fitStatsConfig();

    api.whenCreatingResultStats({ stars: 4, moves: 4, seconds: 22 }, config);

    api.thenFailedWithDomainError('VALIDATION_ERROR', 'stats.stars');
  });

  it('should_reject_restoring_result_stats_when_map_is_empty_or_contains_negative_value', () => {
    const api = new ProgressDomainTestApi();

    api.whenRestoringResultStats({ score: -1 });

    api.thenFailedWithDomainError('VALIDATION_ERROR', 'stats.score');
  });

  it('should_reject_restoring_result_stats_when_key_format_is_invalid', () => {
    const api = new ProgressDomainTestApi();

    api.whenRestoringResultStats({ BadKey: 10 });

    api.thenFailedWithDomainError('VALIDATION_ERROR', 'stats.BadKey');
  });

  it('should_compare_result_stats_independently_of_insertion_order_when_keys_and_values_match', () => {
    const first = ResultStats.restore({ stars: 3, moves: 4, seconds: 22 });
    const second = ResultStats.restore(
      new Map([
        ['seconds', 22],
        ['stars', 3],
        ['moves', 4],
      ]),
    );

    const equal = first.equals(second);

    expect(equal).toBe(true);
    expect(first.has('stars')).toBe(true);
    expect(first.size).toBe(3);
  });

  it('should_rank_higher_endless_score_as_better_when_comparing_game_results', () => {
    const api = new ProgressDomainTestApi();
    const higher = ProgressMother.endlessResult(5000, '2026-11-28T17:30:00.000Z');
    const lower = ProgressMother.endlessResult(4000, '2026-11-28T16:00:00.000Z');

    api.whenComparingGameResults(higher, lower, ProgressMother.endlessStatsConfig());

    api.thenBooleanResultIs(true);
  });

  it('should_break_equal_endless_score_tie_by_earlier_achieved_at_when_comparing_game_results', () => {
    const api = new ProgressDomainTestApi();
    const earlier = ProgressMother.endlessResult(5000, '2026-11-27T10:00:00.000Z');
    const later = ProgressMother.endlessResult(5000, '2026-11-28T10:00:00.000Z');

    api.whenComparingGameResults(earlier, later, ProgressMother.endlessStatsConfig());

    api.thenBooleanResultIs(true);
  });

  it('should_rank_level_results_by_stars_moves_seconds_and_achieved_at_when_comparing_fit_results', () => {
    const api = new ProgressDomainTestApi();
    const faster = ProgressMother.fitLevelResult({
      levelId: 'hexa-fit-001',
      stars: 3,
      moves: 4,
      seconds: 18,
    });
    const slower = ProgressMother.fitLevelResult({
      levelId: 'hexa-fit-001',
      stars: 3,
      moves: 4,
      seconds: 22,
    });

    api.whenComparingLevelResults(faster, slower, ProgressMother.fitStatsConfig());

    api.thenBooleanResultIs(true);
  });

  it('should_break_equal_sort_rank_and_timestamp_tie_by_higher_informative_score_when_comparing_level_results', () => {
    const api = new ProgressDomainTestApi();
    const higherScore = ProgressMother.sortLevelResult({
      levelId: 'hexa-sort-001',
      stars: 3,
      moves: 10,
      score: 150,
      achievedAt: '2026-11-28T16:25:00.000Z',
    });
    const lowerScore = ProgressMother.sortLevelResult({
      levelId: 'hexa-sort-001',
      stars: 3,
      moves: 10,
      score: 120,
      achievedAt: '2026-11-28T16:25:00.000Z',
    });

    api.whenComparingLevelResults(higherScore, lowerScore, ProgressMother.sortStatsConfig());

    api.thenBooleanResultIs(true);
  });

  it('should_prefer_present_informative_score_over_absent_score_when_sort_results_otherwise_tie', () => {
    const api = new ProgressDomainTestApi();
    const withScore = ProgressMother.sortLevelResult({
      levelId: 'hexa-sort-001',
      stars: 3,
      moves: 10,
      score: 0,
      achievedAt: '2026-11-28T16:25:00.000Z',
    });
    const withoutScore = ProgressMother.sortLevelResult({
      levelId: 'hexa-sort-001',
      stars: 3,
      moves: 10,
      achievedAt: '2026-11-28T16:25:00.000Z',
    });

    api.whenComparingLevelResults(withScore, withoutScore, ProgressMother.sortStatsConfig());

    api.thenBooleanResultIs(true);
  });

  it('should_reject_comparing_level_results_when_level_ids_differ', () => {
    const api = new ProgressDomainTestApi();
    const first = ProgressMother.fitLevelResult({
      levelId: 'hexa-fit-001',
      stars: 3,
      moves: 4,
      seconds: 20,
    });
    const second = ProgressMother.fitLevelResult({
      levelId: 'hexa-fit-002',
      stars: 3,
      moves: 4,
      seconds: 20,
    });

    api.whenComparingLevelResults(first, second, ProgressMother.fitStatsConfig());

    api.thenFailedWithDomainError('VALIDATION_ERROR', 'levelId');
    expect(first.levelId.equals(LevelId.create('hexa-fit-001'))).toBe(true);
  });

  it('should_accept_timestamp_exactly_300_seconds_ahead_when_checking_clock_skew_tolerance', () => {
    const api = new ProgressDomainTestApi();

    api.whenCheckingClockSkew('2026-11-28T18:05:00.000Z', '2026-11-28T18:00:00.000Z');

    api.thenBooleanResultIs(true);
  });

  it('should_reject_timestamp_more_than_300_seconds_ahead_when_checking_clock_skew_tolerance', () => {
    const api = new ProgressDomainTestApi();

    api.whenCheckingClockSkew('2026-11-28T18:05:00.001Z', '2026-11-28T18:00:00.000Z');

    api.thenBooleanResultIs(false);
  });

  it('should_reject_negative_seconds_when_creating_clock_skew_tolerance', () => {
    const api = new ProgressDomainTestApi();

    api.whenCreatingClockSkewTolerance(-1);

    api.thenFailedWithDomainError('VALIDATION_ERROR', 'seconds');
    expect(ClockSkewTolerance.default().seconds).toBe(300);
    expect(ClockSkewTolerance.default().equals(ClockSkewTolerance.ofSeconds(300))).toBe(true);
  });
});
