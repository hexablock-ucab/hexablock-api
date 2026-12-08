import { PageRequest } from '../../../../shared/application/page-request';
import { IUseCase } from '../../../../shared/application/ports/use-case';
import { GameId, LevelId, UserId, ValidationError } from '../../../../shared/domain';
import { GameHasNoLevelsError, LevelNotFoundError } from '../../domain';
import { LevelLeaderboardEntry } from '../leaderboards/leaderboard-entries';
import { Rank } from '../leaderboards/rank';
import { GameCatalog } from '../ports/game-catalog';
import { LeaderboardQuery } from '../ports/leaderboard-query';
import { LevelCatalog } from '../ports/level-catalog';
import { UsernameDirectory } from '../ports/username-directory';
import { GetLevelLeaderboardOutput, toLevelLeaderboardEntryOutput } from './leaderboard-output';

export interface GetLevelLeaderboardInput {
  readonly gameId: string;
  readonly levelId: string;
  readonly limit?: number;
  readonly offset?: number;
}

export class GetLevelLeaderboardUseCase implements IUseCase<
  GetLevelLeaderboardInput,
  GetLevelLeaderboardOutput
> {
  constructor(
    private readonly gameCatalog: GameCatalog,
    private readonly levelCatalog: LevelCatalog,
    private readonly leaderboardQuery: LeaderboardQuery,
    private readonly usernameDirectory: UsernameDirectory,
  ) {}

  public async execute(input: GetLevelLeaderboardInput): Promise<GetLevelLeaderboardOutput> {
    const gameId = GameId.create(input.gameId, 'gameId');
    const levelId = LevelId.create(input.levelId, 'levelId');
    const page = PageRequest.create({
      limit: input.limit,
      offset: input.offset,
    });

    const game = await this.gameCatalog.findById(gameId);
    if (!game.mode.isLevelBased()) {
      throw new GameHasNoLevelsError(gameId.value);
    }

    await this.ensureLevelBelongsToGame(gameId, levelId);

    const result = await this.leaderboardQuery.findByLevel(levelId, game.statsConfig, page);
    const usernames =
      result.rows.length === 0
        ? new Map<string, string>()
        : await this.usernameDirectory.findByUserIds(result.rows.map((row) => row.userId));

    const entries = result.rows.map((row, index) =>
      LevelLeaderboardEntry.create({
        rank: Rank.at(page, index),
        userId: row.userId,
        username: this.requireUsername(usernames, row.userId),
        stats: row.stats,
        achievedAt: row.achievedAt,
      }),
    );

    return {
      data: {
        gameId: game.gameId.value,
        levelId: levelId.value,
        entries: entries.map(toLevelLeaderboardEntryOutput),
      },
      pagination: {
        limit: page.limit,
        offset: page.offset,
        total: result.total,
      },
    };
  }

  private async ensureLevelBelongsToGame(gameId: GameId, levelId: LevelId): Promise<void> {
    const levelsOfGame = await this.levelCatalog.findLevelIdsOfGame(gameId);
    for (const candidate of levelsOfGame) {
      if (candidate.equals(levelId)) {
        return;
      }
    }

    const knownGamesByLevel = await this.levelCatalog.findGameIdsByLevelIds([levelId]);
    if (!knownGamesByLevel.has(levelId.value)) {
      throw new LevelNotFoundError(levelId.value, 'levelId');
    }

    throw new ValidationError('Level does not belong to the requested variant', [
      {
        field: 'levelId',
        issue: `Level ${levelId.value} does not belong to variant ${gameId.value}`,
      },
    ]);
  }

  private requireUsername(usernames: ReadonlyMap<string, string>, userId: UserId): string {
    const username = usernames.get(userId.value);
    if (username === undefined) {
      throw new Error(`Username not found for user ${userId.value}`);
    }
    return username;
  }
}
