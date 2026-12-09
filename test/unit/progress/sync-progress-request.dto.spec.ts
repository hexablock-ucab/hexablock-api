import { SyncProgressRequestTestApi } from '../../support/progress/sync-progress-request.test-api';

// The request shape of docs/openapi.yaml (SyncProgressRequest): stats and achievedAt go
// together, and a body carries an endless result or levels, never both.
describe('Sync progress request', () => {
  it('should_parse_only_the_fields_sent_when_body_carries_an_endless_result', () => {
    const api = new SyncProgressRequestTestApi();

    api.whenParsing({
      gameId: 'hexa-lines',
      stats: { score: 4250 },
      achievedAt: '2026-11-28T17:40:00.000Z',
    });

    api.thenParsedAs({
      gameId: 'hexa-lines',
      stats: { score: 4250 },
      achievedAt: '2026-11-28T17:40:00.000Z',
    });
  });

  it('should_reject_on_achieved_at_when_stats_arrives_without_it', () => {
    const api = new SyncProgressRequestTestApi();

    api.whenParsing({ gameId: 'hexa-lines', stats: { score: 4250 } });

    api.thenRejectedOn('achievedAt');
  });

  it('should_reject_on_stats_when_achieved_at_arrives_without_it', () => {
    const api = new SyncProgressRequestTestApi();

    api.whenParsing({ gameId: 'hexa-fit', achievedAt: '2026-11-28T17:40:00.000Z' });

    api.thenRejectedOn('stats');
  });

  it('should_reject_on_levels_when_body_carries_an_endless_result_and_levels', () => {
    const api = new SyncProgressRequestTestApi();

    api.whenParsing({
      gameId: 'hexa-fit',
      stats: { score: 4250 },
      achievedAt: '2026-11-28T17:40:00.000Z',
      levels: [],
    });

    api.thenRejectedOn('levels');
  });
});
