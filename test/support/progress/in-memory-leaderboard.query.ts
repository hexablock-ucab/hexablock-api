import { PageRequest } from '../../../src/shared/application/page-request';
import { GameId, LevelId, VariantStatsConfig } from '../../../src/shared/domain';
import {
  EndlessLeaderboardRow,
  LeaderboardPage,
  LeaderboardQuery,
  LevelBasedGlobalLeaderboardRow,
  LevelLeaderboardRow,
} from '../../../src/modules/progress/application';

export class InMemoryLeaderboardQuery implements LeaderboardQuery {
  private readonly endlessByGame = new Map<string, readonly EndlessLeaderboardRow[]>();
  private readonly globalLevelsByKey = new Map<string, readonly LevelBasedGlobalLeaderboardRow[]>();
  private readonly rowsByLevel = new Map<string, readonly LevelLeaderboardRow[]>();
  private pendingErrors: Error[] = [];

  public seedEndless(gameId: string, rows: readonly EndlessLeaderboardRow[]): void {
    this.endlessByGame.set(gameId, rows);
  }

  public seedLevelBasedGlobal(
    levelIds: readonly string[],
    rows: readonly LevelBasedGlobalLeaderboardRow[],
  ): void {
    const key = [...levelIds].sort().join(',');
    this.globalLevelsByKey.set(key, rows);
  }

  public seedLevel(levelId: string, rows: readonly LevelLeaderboardRow[]): void {
    this.rowsByLevel.set(levelId, rows);
  }

  public failNextCallsWith(errors: readonly Error[]): void {
    this.pendingErrors = [...errors];
  }

  public findEndlessGlobal(
    gameId: GameId,
    _statsConfig: VariantStatsConfig,
    page: PageRequest,
  ): Promise<LeaderboardPage<EndlessLeaderboardRow>> {
    const nextError = this.pendingErrors.shift();
    if (nextError) {
      return Promise.reject(nextError);
    }

    const all = this.endlessByGame.get(gameId.value) ?? [];
    return Promise.resolve({
      rows: all.slice(page.offset, page.offset + page.limit),
      total: all.length,
    });
  }

  public findLevelBasedGlobal(
    levelIds: readonly LevelId[],
    _statsConfig: VariantStatsConfig,
    page: PageRequest,
  ): Promise<LeaderboardPage<LevelBasedGlobalLeaderboardRow>> {
    const nextError = this.pendingErrors.shift();
    if (nextError) {
      return Promise.reject(nextError);
    }

    const key = levelIds
      .map((id) => id.value)
      .sort()
      .join(',');
    const all = this.globalLevelsByKey.get(key) ?? [];
    return Promise.resolve({
      rows: all.slice(page.offset, page.offset + page.limit),
      total: all.length,
    });
  }

  public findByLevel(
    levelId: LevelId,
    _statsConfig: VariantStatsConfig,
    page: PageRequest,
  ): Promise<LeaderboardPage<LevelLeaderboardRow>> {
    const nextError = this.pendingErrors.shift();
    if (nextError) {
      return Promise.reject(nextError);
    }

    const all = this.rowsByLevel.get(levelId.value) ?? [];
    return Promise.resolve({
      rows: all.slice(page.offset, page.offset + page.limit),
      total: all.length,
    });
  }
}
