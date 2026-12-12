import { decorateUseCase } from '../../../src/shared/application/decorators';
import { ServiceUnavailableError } from '../../../src/shared/application/ports/database-health-check';
import { DomainError, GameId, LevelId, ProgressMode, UserId } from '../../../src/shared/domain';
import {
  GameProgressOutput,
  SyncProgressBody,
  SyncProgressInput,
  ISyncProgressUseCase,
  SyncProgressUseCase,
} from '../../../src/modules/progress/application';
import { PlayerProgress } from '../../../src/modules/progress/domain';
import { CountingUseCase } from '../counting-use-case';
import { FixedClock } from '../fixed-clock';
import { RecordingUseCaseLogger } from '../recording-use-case-logger';
import { InMemoryGameCatalog } from './in-memory-game-catalog';
import { InMemoryLevelCatalog } from './in-memory-level-catalog';
import { InMemoryProgressRepository } from './in-memory-progress.repository';
import { ProgressMother } from './progress.mother';

class TransientFailure extends Error {
  public readonly transient = true;
}

export class SyncProgressUseCaseTestApi {
  private readonly gameCatalog = new InMemoryGameCatalog();
  private readonly levelCatalog = new InMemoryLevelCatalog();
  private readonly repository = new InMemoryProgressRepository();
  private readonly logger = new RecordingUseCaseLogger();
  private readonly clock = new FixedClock(ProgressMother.NOW);
  private useCase: ISyncProgressUseCase;
  private output: GameProgressOutput | undefined;
  private error: unknown;
  private reached: CountingUseCase<SyncProgressInput, GameProgressOutput> | undefined;

  constructor() {
    this.useCase = new SyncProgressUseCase(
      this.gameCatalog,
      this.levelCatalog,
      this.repository,
      this.clock,
    );
  }

  public givenStandardCatalog(): this {
    this.gameCatalog.seed({
      gameId: GameId.create('hexa-lines'),
      mode: ProgressMode.endless(),
      statsConfig: ProgressMother.endlessStatsConfig(),
    });
    this.gameCatalog.seed({
      gameId: GameId.create('hexa-merge'),
      mode: ProgressMode.endless(),
      statsConfig: ProgressMother.endlessStatsConfig(),
    });
    this.gameCatalog.seed({
      gameId: GameId.create('hexa-fit'),
      mode: ProgressMode.levels(),
      statsConfig: ProgressMother.fitStatsConfig(),
    });
    this.gameCatalog.seed({
      gameId: GameId.create('hexa-sort'),
      mode: ProgressMode.levels(),
      statsConfig: ProgressMother.sortStatsConfig(),
    });

    this.levelCatalog.registerLevels(GameId.create('hexa-fit'), ['hexa-fit-001', 'hexa-fit-002']);
    this.levelCatalog.registerLevels(GameId.create('hexa-sort'), [
      'hexa-sort-001',
      'hexa-sort-002',
    ]);
    return this;
  }

  public givenDecoratedWithAspects(): this {
    this.reached = new CountingUseCase(
      new SyncProgressUseCase(this.gameCatalog, this.levelCatalog, this.repository, this.clock),
    );
    this.useCase = decorateUseCase(this.reached, {
      useCaseName: 'SyncProgressUseCase',
      logger: this.logger,
      clock: this.clock,
      authorization: { allowedRoles: ['PLAYER', 'ADMIN'] },
      resilience: {
        maxAttempts: 2,
        isRetryable: (err) => err instanceof TransientFailure,
        translateError: (err) =>
          err instanceof TransientFailure ? new ServiceUnavailableError() : null,
      },
      extractMetadata: (input) => ({
        actorId: input.actor?.userId,
        actorRole: input.actor?.role,
        gameId: input.gameId,
      }),
    });
    return this;
  }

  public givenStoredProgress(...entries: readonly PlayerProgress[]): this {
    for (const entry of entries) {
      this.repository.seed(entry);
    }
    return this;
  }

  public givenRepositoryWillFailOnceWithTransientError(): this {
    this.repository.failNextSyncOnce(new TransientFailure('temporary connection reset'));
    return this;
  }

  // A caller that ignores the type, as a route without the guard would, sends no actor at all.
  public async whenSyncedWithoutActor(input: SyncProgressBody): Promise<void> {
    await this.whenSynced(input as SyncProgressInput);
  }

  public async whenSynced(input: SyncProgressInput): Promise<void> {
    this.output = undefined;
    this.error = undefined;
    try {
      this.output = await this.useCase.execute(input);
    } catch (error: unknown) {
      this.error = error;
    }
  }

  public thenReturnedEquals(expected: GameProgressOutput): void {
    expect(this.error).toBeUndefined();
    expect(this.output).toEqual(expected);
  }

  public async thenStoredEndlessScoreIs(
    userId: string,
    gameId: string,
    expectedScore: number,
  ): Promise<void> {
    const stored = await this.repository.findForGame(
      UserId.create(userId),
      GameId.create(gameId),
      ProgressMode.endless(),
      new Set<LevelId>(),
    );
    expect(stored.endlessResult?.stats.get('score')).toBe(expectedScore);
  }

  public async thenStoredLevelStatsAre(
    userId: string,
    gameId: string,
    levelId: string,
    expectedStats: Readonly<Record<string, number>>,
  ): Promise<void> {
    const levelIds = await this.levelCatalog.findLevelIdsOfGame(GameId.create(gameId));
    const stored = await this.repository.findForGame(
      UserId.create(userId),
      GameId.create(gameId),
      ProgressMode.levels(),
      levelIds,
    );
    expect(stored.bestResultFor(LevelId.create(levelId))?.stats.toPlainObject()).toEqual(
      expectedStats,
    );
  }

  public thenUseCaseWasNotReached(): void {
    expect(this.reached?.executions).toBe(0);
  }

  public thenFailedWithCode(expectedCode: string, expectedField?: string): void {
    expect(this.error).toBeInstanceOf(DomainError);
    const domainError = this.error as DomainError;
    expect(domainError.code()).toBe(expectedCode);
    if (expectedField !== undefined) {
      expect(domainError.details().some((detail) => detail.field === expectedField)).toBe(true);
    }
  }

  public thenSuccessWasLogged(): void {
    expect(this.logger.successLogs).toHaveLength(1);
    expect(this.logger.successLogs[0].useCase).toBe('SyncProgressUseCase');
  }
}
