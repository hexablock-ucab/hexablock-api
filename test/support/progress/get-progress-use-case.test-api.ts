import { decorateUseCase } from '../../../src/shared/application/decorators';
import { IUseCase } from '../../../src/shared/application/ports/use-case';
import { DomainError, GameId, ProgressMode } from '../../../src/shared/domain';
import {
  GetProgressInput,
  GetProgressOutput,
  GetProgressUseCase,
} from '../../../src/modules/progress/application';
import { PlayerProgress } from '../../../src/modules/progress/domain';
import { FixedClock } from '../fixed-clock';
import { RecordingUseCaseLogger } from '../recording-use-case-logger';
import { InMemoryGameCatalog } from './in-memory-game-catalog';
import { InMemoryLevelCatalog } from './in-memory-level-catalog';
import { InMemoryProgressRepository } from './in-memory-progress.repository';
import { ProgressMother } from './progress.mother';

export class GetProgressUseCaseTestApi {
  private readonly gameCatalog = new InMemoryGameCatalog();
  private readonly levelCatalog = new InMemoryLevelCatalog();
  private readonly repository = new InMemoryProgressRepository();
  private readonly logger = new RecordingUseCaseLogger();
  private readonly clock = new FixedClock(ProgressMother.NOW);
  private useCase: IUseCase<GetProgressInput, GetProgressOutput>;
  private output: GetProgressOutput | undefined;
  private error: unknown;

  constructor() {
    this.useCase = new GetProgressUseCase(this.gameCatalog, this.levelCatalog, this.repository);
  }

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

  public givenDecoratedWithAspects(): this {
    this.useCase = decorateUseCase(
      new GetProgressUseCase(this.gameCatalog, this.levelCatalog, this.repository),
      {
        useCaseName: 'GetProgressUseCase',
        logger: this.logger,
        clock: this.clock,
        authorization: { allowedRoles: ['PLAYER', 'ADMIN'] },
        extractMetadata: (input) => ({
          actorId: input.actor?.userId,
          actorRole: input.actor?.role,
          gameId: input.gameId,
        }),
      },
    );
    return this;
  }

  public givenStoredProgress(...entries: readonly PlayerProgress[]): this {
    for (const entry of entries) {
      this.repository.seed(entry);
    }
    return this;
  }

  public async whenExecuted(input: GetProgressInput): Promise<void> {
    this.output = undefined;
    this.error = undefined;
    try {
      this.output = await this.useCase.execute(input);
    } catch (error: unknown) {
      this.error = error;
    }
  }

  public thenReturnedProgressEquals(expected: GetProgressOutput): void {
    expect(this.error).toBeUndefined();
    expect(this.output).toEqual(expected);
  }

  public thenFailedWithCode(expectedCode: string, expectedField?: string): void {
    expect(this.error).toBeInstanceOf(DomainError);
    const domainError = this.error as DomainError;
    expect(domainError.code).toBe(expectedCode);
    if (expectedField !== undefined) {
      expect(domainError.details.some((detail) => detail.field === expectedField)).toBe(true);
    }
  }

  public thenSuccessWasLogged(): void {
    expect(this.logger.successLogs).toHaveLength(1);
    expect(this.logger.successLogs[0].useCase).toBe('GetProgressUseCase');
  }
}
