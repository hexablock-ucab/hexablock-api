import { LevelId, ProgressMode, Timestamp } from '../../../src/shared/domain';
import { ProgressDomainTestApi } from '../../support/progress/progress-domain.test-api';
import { ProgressMother } from '../../support/progress/progress.mother';

describe('PlayerProgress submission rules and merge semantics', () => {
  it('should_create_empty_endless_progress_when_submission_is_read_only', () => {
    const api = new ProgressDomainTestApi();

    api.whenBuildingSubmission({
      gameId: 'hexa-lines',
      mode: ProgressMode.endless(),
      statsConfig: ProgressMother.endlessStatsConfig(),
      submission: { kind: 'read-only' },
    });

    api.thenProgressIsEmpty();
  });

  it('should_create_empty_level_based_progress_when_submission_is_read_only', () => {
    const api = new ProgressDomainTestApi();

    api.whenBuildingSubmission({
      gameId: 'hexa-fit',
      mode: ProgressMode.levels(),
      statsConfig: ProgressMother.fitStatsConfig(),
      submission: { kind: 'read-only' },
    });

    api.thenProgressIsEmpty();
  });

  it('should_reject_levels_submission_when_variant_is_endless', () => {
    const api = new ProgressDomainTestApi();

    api.whenBuildingSubmission({
      gameId: 'hexa-lines',
      mode: ProgressMode.endless(),
      statsConfig: ProgressMother.endlessStatsConfig(),
      submission: { kind: 'levels', levels: [] },
    });

    api.thenFailedWithDomainError('VALIDATION_ERROR', 'levels');
  });

  it('should_reject_endless_submission_on_stats_and_achieved_at_when_variant_is_level_based', () => {
    const api = new ProgressDomainTestApi();

    api.whenBuildingSubmission({
      gameId: 'hexa-fit',
      mode: ProgressMode.levels(),
      statsConfig: ProgressMother.fitStatsConfig(),
      submission: {
        kind: 'endless',
        stats: { stars: 3, moves: 4, seconds: 20 },
        achievedAt: Timestamp.fromIsoString('2026-11-28T17:00:00.000Z'),
      },
    });

    api.thenFailedWithDomainError('VALIDATION_ERROR', 'stats');
    api.thenFailedWithDomainError('VALIDATION_ERROR', 'achievedAt');
  });

  it('should_reject_level_submission_when_level_id_does_not_belong_to_game', () => {
    const api = new ProgressDomainTestApi();

    api.whenBuildingSubmission({
      gameId: 'hexa-fit',
      mode: ProgressMode.levels(),
      statsConfig: ProgressMother.fitStatsConfig(),
      levelsOfGame: new Set([LevelId.create('hexa-fit-001')]),
      submission: {
        kind: 'levels',
        levels: [
          {
            levelId: LevelId.create('hexa-sort-001'),
            stats: { stars: 3, moves: 4, seconds: 20 },
            achievedAt: Timestamp.fromIsoString('2026-11-28T17:00:00.000Z'),
          },
        ],
      },
    });

    api.thenFailedWithDomainError('VALIDATION_ERROR', 'levels[0].levelId');
  });

  it('should_reject_level_submission_when_duplicate_level_id_appears_in_same_payload', () => {
    const api = new ProgressDomainTestApi();

    api.whenBuildingSubmission({
      gameId: 'hexa-fit',
      mode: ProgressMode.levels(),
      statsConfig: ProgressMother.fitStatsConfig(),
      levelsOfGame: new Set([LevelId.create('hexa-fit-001')]),
      submission: {
        kind: 'levels',
        levels: [
          {
            levelId: LevelId.create('hexa-fit-001'),
            stats: { stars: 2, moves: 8, seconds: 35 },
            achievedAt: Timestamp.fromIsoString('2026-11-28T17:00:00.000Z'),
          },
          {
            levelId: LevelId.create('hexa-fit-001'),
            stats: { stars: 3, moves: 4, seconds: 20 },
            achievedAt: Timestamp.fromIsoString('2026-11-28T17:10:00.000Z'),
          },
        ],
      },
    });

    api.thenFailedWithDomainError('VALIDATION_ERROR', 'levels[1].levelId');
  });

  it('should_reject_endless_submission_when_achieved_at_exceeds_clock_skew_tolerance', () => {
    const api = new ProgressDomainTestApi();

    api.whenBuildingSubmission({
      gameId: 'hexa-lines',
      mode: ProgressMode.endless(),
      statsConfig: ProgressMother.endlessStatsConfig(),
      submission: {
        kind: 'endless',
        stats: { score: 4250 },
        achievedAt: Timestamp.fromIsoString('2026-11-28T18:06:00.000Z'),
      },
      now: Timestamp.fromIsoString('2026-11-28T18:00:00.000Z'),
    });

    api.thenFailedWithDomainError('VALIDATION_ERROR', 'achievedAt');
  });

  it('should_reject_level_submission_when_achieved_at_exceeds_clock_skew_tolerance', () => {
    const api = new ProgressDomainTestApi();

    api.whenBuildingSubmission({
      gameId: 'hexa-fit',
      mode: ProgressMode.levels(),
      statsConfig: ProgressMother.fitStatsConfig(),
      levelsOfGame: new Set([LevelId.create('hexa-fit-001')]),
      submission: {
        kind: 'levels',
        levels: [
          {
            levelId: LevelId.create('hexa-fit-001'),
            stats: { stars: 3, moves: 4, seconds: 20 },
            achievedAt: Timestamp.fromIsoString('2026-11-28T18:05:01.000Z'),
          },
        ],
      },
      now: Timestamp.fromIsoString('2026-11-28T18:00:00.000Z'),
    });

    api.thenFailedWithDomainError('VALIDATION_ERROR', 'levels[0].achievedAt');
  });

  it('should_reject_restore_when_mode_contradicts_stored_results', () => {
    const api = new ProgressDomainTestApi();

    api.whenRestoringProgress({
      gameId: 'hexa-lines',
      mode: ProgressMode.endless(),
      endlessResult: null,
      levelResults: [
        ProgressMother.fitLevelResult({
          levelId: 'hexa-fit-001',
          stars: 3,
          moves: 4,
          seconds: 20,
        }),
      ],
    });

    api.thenFailedWithDomainError('VALIDATION_ERROR', 'levels');
  });

  it('should_keep_higher_endless_score_and_be_commutative_and_idempotent_when_merging_endless_progress', () => {
    const api = new ProgressDomainTestApi();
    const config = ProgressMother.endlessStatsConfig();
    const lower = ProgressMother.endlessProgress({
      score: 4250,
      achievedAt: '2026-11-28T17:40:00.000Z',
    });
    const higher = ProgressMother.endlessProgress({
      score: 5100,
      achievedAt: '2026-11-27T11:15:00.000Z',
    });

    api.whenMergingBothOrders(lower, higher, config);

    api.thenBothMergeOrdersAreEqual();
    api.thenEndlessResultIs({ score: 5100 }, '2026-11-27T11:15:00.000Z');
    api.whenMerging(higher, higher, config);
    api.thenMergedProgressHasTheResultsOf(higher);
  });

  it('should_take_union_of_levels_and_keep_best_per_level_when_merging_level_based_progress', () => {
    const api = new ProgressDomainTestApi();
    const config = ProgressMother.fitStatsConfig();
    const serverProgress = ProgressMother.levelBasedProgress({
      gameId: 'hexa-fit',
      levels: [
        ProgressMother.fitLevelResult({
          levelId: 'hexa-fit-001',
          stars: 2,
          moves: 6,
          seconds: 30,
          achievedAt: '2026-11-26T10:00:00.000Z',
        }),
        ProgressMother.fitLevelResult({
          levelId: 'hexa-fit-002',
          stars: 3,
          moves: 5,
          seconds: 25,
          achievedAt: '2026-11-26T11:00:00.000Z',
        }),
      ],
    });
    const clientProgress = ProgressMother.levelBasedProgress({
      gameId: 'hexa-fit',
      levels: [
        ProgressMother.fitLevelResult({
          levelId: 'hexa-fit-001',
          stars: 3,
          moves: 4,
          seconds: 22,
          achievedAt: '2026-11-28T16:10:00.000Z',
        }),
        ProgressMother.fitLevelResult({
          levelId: 'hexa-fit-002',
          stars: 3,
          moves: 7,
          seconds: 20,
          achievedAt: '2026-11-28T16:20:00.000Z',
        }),
        ProgressMother.fitLevelResult({
          levelId: 'hexa-fit-003',
          stars: 1,
          moves: 12,
          seconds: 60,
          achievedAt: '2026-11-28T16:30:00.000Z',
        }),
      ],
    });

    api.whenMergingBothOrders(serverProgress, clientProgress, config);

    api.thenBothMergeOrdersAreEqual();
    api.thenCompletedLevelCountIs(3);
    api.thenLevelResultIs(
      'hexa-fit-001',
      { moves: 4, seconds: 22, stars: 3 },
      '2026-11-28T16:10:00.000Z',
    );
    api.thenLevelResultIs(
      'hexa-fit-002',
      { moves: 5, seconds: 25, stars: 3 },
      '2026-11-26T11:00:00.000Z',
    );
    api.thenLevelResultIs(
      'hexa-fit-003',
      { moves: 12, seconds: 60, stars: 1 },
      '2026-11-28T16:30:00.000Z',
    );
  });

  it('should_remain_strictly_commutative_on_informative_score_tie_breaker_when_merging_sort_progress', () => {
    const api = new ProgressDomainTestApi();
    const config = ProgressMother.sortStatsConfig();
    const deviceA = ProgressMother.levelBasedProgress({
      gameId: 'hexa-sort',
      levels: [
        ProgressMother.sortLevelResult({
          levelId: 'hexa-sort-001',
          stars: 3,
          moves: 10,
          score: 110,
          achievedAt: '2026-11-28T16:25:00.000Z',
        }),
      ],
    });
    const deviceB = ProgressMother.levelBasedProgress({
      gameId: 'hexa-sort',
      levels: [
        ProgressMother.sortLevelResult({
          levelId: 'hexa-sort-001',
          stars: 3,
          moves: 10,
          score: 180,
          achievedAt: '2026-11-28T16:25:00.000Z',
        }),
      ],
    });

    api.whenMergingBothOrders(deviceA, deviceB, config);

    api.thenBothMergeOrdersAreEqual();
    api.thenLevelResultIs(
      'hexa-sort-001',
      { moves: 10, score: 180, stars: 3 },
      '2026-11-28T16:25:00.000Z',
    );
    api.whenMerging(deviceB, deviceB, config);
    api.thenMergedProgressHasTheResultsOf(deviceB);
  });

  it('should_reject_merge_when_users_games_or_modes_differ', () => {
    const api = new ProgressDomainTestApi();
    const userA = ProgressMother.endlessProgress({ userId: ProgressMother.DEFAULT_USER_ID });
    const userB = ProgressMother.endlessProgress({ userId: ProgressMother.OTHER_USER_ID });

    api.whenMerging(userA, userB, ProgressMother.endlessStatsConfig());

    api.thenFailedWithDomainError('VALIDATION_ERROR', 'userId');
  });

  it('should_reject_merge_when_game_ids_differ', () => {
    const api = new ProgressDomainTestApi();
    const lines = ProgressMother.endlessProgress({ gameId: 'hexa-lines' });
    const merge = ProgressMother.endlessProgress({ gameId: 'hexa-merge' });

    api.whenMerging(lines, merge, ProgressMother.endlessStatsConfig());

    api.thenFailedWithDomainError('VALIDATION_ERROR', 'gameId');
  });

  it('should_reject_merge_when_progress_modes_differ', () => {
    const api = new ProgressDomainTestApi();
    const endless = ProgressMother.endlessProgress({ gameId: 'hexa-lines' });
    const levels = ProgressMother.levelBasedProgress({ gameId: 'hexa-lines' });

    api.whenMerging(endless, levels, ProgressMother.endlessStatsConfig());

    api.thenFailedWithDomainError('VALIDATION_ERROR', 'progressMode');
  });

  it('should_be_equal_when_user_and_game_match_even_if_results_differ', () => {
    const api = new ProgressDomainTestApi();
    const before = ProgressMother.endlessProgress({ score: 4250 });
    const after = ProgressMother.endlessProgress({ score: 5100 });

    api.whenComparingIdentity(before, after);

    api.thenBooleanResultIs(true);
  });

  it('should_not_be_equal_when_game_differs_even_if_results_match', () => {
    const api = new ProgressDomainTestApi();
    const lines = ProgressMother.endlessProgress({ gameId: 'hexa-lines', score: 4250 });
    const merge = ProgressMother.endlessProgress({ gameId: 'hexa-merge', score: 4250 });

    api.whenComparingIdentity(lines, merge);

    api.thenBooleanResultIs(false);
  });
});
