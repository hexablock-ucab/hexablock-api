import { decorateUseCase } from '../../../src/shared/application/decorators';
import { ServiceUnavailableError } from '../../../src/shared/application/ports/database-health-check';
import { IUseCase } from '../../../src/shared/application/ports/use-case';
import { DomainError, GameId, ProgressMode, Timestamp, UserId } from '../../../src/shared/domain';
import {
  GetLevelLeaderboardInput,
  GetLevelLeaderboardOutput,
  GetLevelLeaderboardUseCase,
  LevelLeaderboardRow,
} from '../../../src/modules/progress/application';
import { ResultStats } from '../../../src/modules/progress/domain';
import { FixedClock } from '../fixed-clock';
import { RecordingUseCaseLogger } from '../recording-use-case-logger';
import { InMemoryGameCatalog } from './in-memory-game-catalog';
import { InMemoryLeaderboardQuery } from './in-memory-leaderboard.query';
import { InMemoryLevelCatalog } from './in-memory-level-catalog';
import { InMemoryUsernameDirectory } from './in-memory-username-directory';
import { ProgressMother } from './progress.mother';

export class GetLevelLeaderboardUseCaseTestApi {
  private readonly gameCatalog = new InMemoryGameCatalog();
  private readonly levelCatalog = new InMemoryLevelCatalog();
  private readonly leaderboardQuery = new InMemoryLeaderboardQuery();
  private readonly usernameDirectory = new InMemoryUsernameDirectory();
  private readonly logger = new RecordingUseCaseLogger();
  private readonly clock = new FixedClock(ProgressMother.NOW);
  private decorated = false;
  private output: GetLevelLeaderboardOutput | undefined;
  private error: unknown;

  public givenStandardCatalog(): this {
    this.gameCatalog.seed({
      gameId: GameId.create('hexa-lines'),
      mode: ProgressMode.ENDLESS,
      statsConfig: ProgressMother.endlessStatsConfig(),
    });
    this.gameCatalog.seed({
      gameId: GameId.create('hexa-merge'),
      mode: ProgressMode.ENDLESS,
      statsConfig: ProgressMother.endlessStatsConfig(),
    });
    this.gameCatalog.seed({
      gameId: GameId.create('hexa-fit'),
      mode: ProgressMode.LEVELS,
      statsConfig: ProgressMother.fitStatsConfig(),
    });
    this.gameCatalog.seed({
      gameId: GameId.create('hexa-sort'),
      mode: ProgressMode.LEVELS,
      statsConfig: ProgressMother.sortStatsConfig(),
    });
    this.levelCatalog.registerLevels(GameId.create('hexa-fit'), ['hexa-fit-001', 'hexa-fit-002']);
    this.levelCatalog.registerLevels(GameId.create('hexa-sort'), [
      'hexa-sort-001',
      'hexa-sort-002',
    ]);
    return this;
  }

  public givenUsernames(entries: Readonly<Record<string, string>>): this {
    for (const [userId, username] of Object.entries(entries)) {
      this.usernameDirectory.register(userId, username);
    }
    return this;
  }

  public givenLevelRows(
    levelId: string,
    rows: readonly {
      readonly userId: string;
      readonly stats: Readonly<Record<string, number>>;
      readonly achievedAt: string;
    }[],
  ): this {
    const mapped: LevelLeaderboardRow[] = rows.map((row) => ({
      userId: UserId.create(row.userId),
      stats: ResultStats.restore(row.stats),
      achievedAt: Timestamp.fromIsoString(row.achievedAt),
    }));
    this.leaderboardQuery.seedLevel(levelId, mapped);
    return this;
  }

  public givenDecoratedWithAspects(): this {
    this.decorated = true;
    return this;
  }

  public async whenExecuted(input: GetLevelLeaderboardInput): Promise<void> {
    this.output = undefined;
    this.error = undefined;

    const core = new GetLevelLeaderboardUseCase(
      this.gameCatalog,
      this.levelCatalog,
      this.leaderboardQuery,
      this.usernameDirectory,
    );

    const useCase: IUseCase<GetLevelLeaderboardInput, GetLevelLeaderboardOutput> = this.decorated
      ? decorateUseCase(core, {
          useCaseName: 'GetLevelLeaderboardUseCase',
          logger: this.logger,
          clock: this.clock,
          resilience: {
            maxAttempts: 2,
            isRetryable: () => false,
            translateError: () => new ServiceUnavailableError(),
          },
          extractMetadata: (params) => ({
            gameId: params.gameId,
            levelId: params.levelId,
            limit: params.limit,
            offset: params.offset,
          }),
        })
      : core;

    try {
      this.output = await useCase.execute(input);
    } catch (err) {
      this.error = err;
    }
  }

  public thenReturnedLeaderboardEquals(expected: GetLevelLeaderboardOutput): void {
    expect(this.error).toBeUndefined();
    expect(this.output).toEqual(expected);
  }

  public thenFailedWithCode(expectedCode: string, expectedField?: string): void {
    expect(this.output).toBeUndefined();
    expect(this.error).toBeInstanceOf(DomainError);
    const domainError = this.error as DomainError;
    expect(domainError.code).toBe(expectedCode);
    if (expectedField !== undefined) {
      expect(domainError.details.some((detail) => detail.field === expectedField)).toBe(true);
    }
  }

  public thenFailedWithUnexpectedError(expectedMessageFragment: string): void {
    expect(this.output).toBeUndefined();
    expect(this.error).toBeInstanceOf(Error);
    expect((this.error as Error).message).toContain(expectedMessageFragment);
  }

  public thenSuccessWasLogged(): void {
    expect(this.logger.successLogs.length).toBe(1);
    expect(this.logger.successLogs[0].useCase).toBe('GetLevelLeaderboardUseCase');
  }
}
