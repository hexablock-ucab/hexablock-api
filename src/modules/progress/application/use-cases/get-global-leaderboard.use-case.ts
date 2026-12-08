import { PageRequest } from '../../../../shared/application/page-request';
import { IUseCase } from '../../../../shared/application/ports/use-case';
import { GameId, UserId } from '../../../../shared/domain';
import {
  EndlessLeaderboardEntry,
  LevelBasedLeaderboardEntry,
} from '../leaderboards/leaderboard-entries';
import { Rank } from '../leaderboards/rank';
import { GameCatalog } from '../ports/game-catalog';
import { LeaderboardQuery } from '../ports/leaderboard-query';
import { LevelCatalog } from '../ports/level-catalog';
import { UsernameDirectory } from '../ports/username-directory';
import {
  GetGlobalLeaderboardOutput,
  toEndlessLeaderboardEntryOutput,
  toLevelBasedLeaderboardEntryOutput,
} from './leaderboard-output';

export interface GetGlobalLeaderboardInput {
  readonly gameId: string;
  readonly limit?: number;
  readonly offset?: number;
}

export class GetGlobalLeaderboardUseCase implements IUseCase<
  GetGlobalLeaderboardInput,
  GetGlobalLeaderboardOutput
> {
  constructor(
    private readonly gameCatalog: GameCatalog,
    private readonly levelCatalog: LevelCatalog,
    private readonly leaderboardQuery: LeaderboardQuery,
    private readonly usernameDirectory: UsernameDirectory,
  ) {}

  public async execute(input: GetGlobalLeaderboardInput): Promise<GetGlobalLeaderboardOutput> {
    const gameId = GameId.create(input.gameId, 'gameId');
    const page = PageRequest.create({
      limit: input.limit,
      offset: input.offset,
    });
    const game = await this.gameCatalog.findById(gameId);

    if (game.mode.isEndless()) {
      const result = await this.leaderboardQuery.findEndlessGlobal(gameId, game.statsConfig, page);
      const usernames = await this.resolveUsernames(result.rows.map((row) => row.userId));
      const entries = result.rows.map((row, index) =>
        EndlessLeaderboardEntry.create({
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
          progressMode: game.mode.value,
          entries: entries.map(toEndlessLeaderboardEntryOutput),
        },
        pagination: {
          limit: page.limit,
          offset: page.offset,
          total: result.total,
        },
      };
    }

    const levelIds = Array.from(await this.levelCatalog.findLevelIdsOfGame(gameId));
    if (levelIds.length === 0) {
      return {
        data: {
          gameId: game.gameId.value,
          progressMode: game.mode.value,
          entries: [],
        },
        pagination: {
          limit: page.limit,
          offset: page.offset,
          total: 0,
        },
      };
    }

    const result = await this.leaderboardQuery.findLevelBasedGlobal(
      levelIds,
      game.statsConfig,
      page,
    );
    const usernames = await this.resolveUsernames(result.rows.map((row) => row.userId));
    const entries = result.rows.map((row, index) =>
      LevelBasedLeaderboardEntry.create({
        rank: Rank.at(page, index),
        userId: row.userId,
        username: this.requireUsername(usernames, row.userId),
        levelsCompleted: row.levelsCompleted,
        stats: row.stats,
        achievedAt: row.achievedAt,
      }),
    );

    return {
      data: {
        gameId: game.gameId.value,
        progressMode: game.mode.value,
        entries: entries.map(toLevelBasedLeaderboardEntryOutput),
      },
      pagination: {
        limit: page.limit,
        offset: page.offset,
        total: result.total,
      },
    };
  }

  private async resolveUsernames(userIds: readonly UserId[]): Promise<ReadonlyMap<string, string>> {
    if (userIds.length === 0) {
      return new Map();
    }
    return this.usernameDirectory.findByUserIds(userIds);
  }

  private requireUsername(usernames: ReadonlyMap<string, string>, userId: UserId): string {
    const username = usernames.get(userId.value);
    if (username === undefined) {
      throw new Error(`Username not found for user ${userId.value}`);
    }
    return username;
  }
}
