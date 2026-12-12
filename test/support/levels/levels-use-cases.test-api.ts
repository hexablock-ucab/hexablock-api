import { AuthenticatedActor } from '../../../src/shared/application/decorators';
import { DomainError, GameId, LevelId } from '../../../src/shared/domain';
import {
  CreateLevelInput,
  LevelDocumentChecker,
  CreateLevelUseCase,
  ICreateLevelUseCase,
  FindGameOutput,
  FindGameUseCase,
  IFindGameUseCase,
  FindGamesOfLevelsUseCase,
  FindLevelIdsOfGameUseCase,
  GameOfLevel,
  IFindGamesOfLevelsUseCase,
  IFindLevelIdsOfGameUseCase,
  ListLevelsInput,
  ListLevelsOutput,
  ListLevelsUseCase,
  IListLevelsUseCase,
  UpdateLevelInput,
  UpdateLevelUseCase,
  IUpdateLevelUseCase,
} from '../../../src/modules/levels/application';
import {
  Game,
  HexaFitLevelValidator,
  HexaSortLevelValidator,
  LevelDefinition,
  LevelDocumentObject,
  LevelValidatorRegistry,
} from '../../../src/modules/levels/domain';
import { FixedClock } from '../fixed-clock';
import {
  AcceptingLevelDocumentChecker,
  RejectingLevelDocumentChecker,
} from './level-document-checkers';
import { InMemoryGameCatalogReader } from './in-memory-game-catalog-reader';
import { InMemoryLevelRepository } from './in-memory-level-repository';
import { LevelMother } from './level.mother';

export class LevelsUseCasesTestApi {
  private static readonly ADMIN: AuthenticatedActor = { userId: 'admin-1', role: 'ADMIN' };

  private readonly gameCatalog = new InMemoryGameCatalogReader(LevelMother.allBuiltInGames());
  private readonly levelRepository = new InMemoryLevelRepository();
  private readonly validatorRegistry = new LevelValidatorRegistry([
    new HexaFitLevelValidator(),
    new HexaSortLevelValidator(),
  ]);
  private documentChecker: LevelDocumentChecker = new AcceptingLevelDocumentChecker();
  private clock = new FixedClock(LevelMother.DEFAULT_NOW);
  private output: unknown;
  private thrownError: unknown;

  public static create(): LevelsUseCasesTestApi {
    return new LevelsUseCasesTestApi();
  }

  public givenClockAt(isoTimestamp: string): this {
    this.clock = new FixedClock(isoTimestamp);
    return this;
  }

  public givenDocumentBreakingTheSchema(): this {
    this.documentChecker = new RejectingLevelDocumentChecker();
    return this;
  }

  public givenGame(game: Game): this {
    this.gameCatalog.seed(game);
    return this;
  }

  public givenStoredLevels(...levels: readonly LevelDefinition[]): this {
    for (const level of levels) {
      this.levelRepository.seed(level);
    }
    return this;
  }

  public async whenListingLevels(input: ListLevelsInput = {}): Promise<void> {
    const useCase: IListLevelsUseCase = new ListLevelsUseCase(
      this.gameCatalog,
      this.levelRepository,
      this.clock,
    );
    await this.capture(() => useCase.execute(input));
  }

  // The authorization aspect admits only an ADMIN; the use case itself runs behind it.
  public async whenCreatingLevel(command: Omit<CreateLevelInput, 'actor'>): Promise<void> {
    const input: CreateLevelInput = { ...command, actor: LevelsUseCasesTestApi.ADMIN };
    const useCase: ICreateLevelUseCase = new CreateLevelUseCase(
      this.gameCatalog,
      this.levelRepository,
      this.validatorRegistry,
      this.documentChecker,
      this.clock,
    );
    await this.capture(() => useCase.execute(input));
  }

  // The authorization aspect admits only an ADMIN; the use case itself runs behind it.
  public async whenUpdatingLevel(command: Omit<UpdateLevelInput, 'actor'>): Promise<void> {
    const input: UpdateLevelInput = { ...command, actor: LevelsUseCasesTestApi.ADMIN };
    const useCase: IUpdateLevelUseCase = new UpdateLevelUseCase(
      this.levelRepository,
      this.validatorRegistry,
      this.documentChecker,
      this.clock,
    );
    await this.capture(() => useCase.execute(input));
  }

  public async whenFindingGame(gameId: string): Promise<void> {
    const useCase: IFindGameUseCase = new FindGameUseCase(this.gameCatalog);
    await this.capture(() => useCase.execute({ gameId: GameId.create(gameId) }));
  }

  public async whenFindingLevelIdsOfGame(gameId: string): Promise<void> {
    const useCase: IFindLevelIdsOfGameUseCase = new FindLevelIdsOfGameUseCase(
      this.gameCatalog,
      this.levelRepository,
    );
    await this.capture(() => useCase.execute({ gameId: GameId.create(gameId) }));
  }

  public async whenFindingGamesOfLevels(): Promise<void> {
    const useCase: IFindGamesOfLevelsUseCase = new FindGamesOfLevelsUseCase(this.levelRepository);
    await this.capture(() => useCase.execute({}));
  }

  public thenListedLevelsAre(expectedLevelIds: readonly string[], expectedSyncedAt: string): void {
    expect(this.thrownError).toBeUndefined();
    const result = this.output as ListLevelsOutput;
    expect(result.syncedAt).toBe(expectedSyncedAt);
    expect(result.levels.map((level) => level.levelId)).toEqual(expectedLevelIds);
  }

  public thenReturnedLevelIs(expectedLevelId: string, expectedVersion: number): void {
    expect(this.thrownError).toBeUndefined();
    const result = this.output as LevelDocumentObject;
    expect(result.levelId).toBe(expectedLevelId);
    expect(result.version).toBe(expectedVersion);
  }

  public thenRepositoryStoresLevel(
    expectedLevelId: string,
    expectedVersion: number,
    expectedUpdatedAtIso: string,
  ): void {
    const stored = this.levelRepository
      .allStored()
      .find((item) => item.levelId.value === expectedLevelId);
    expect(stored).toBeDefined();
    expect(stored?.version.value).toBe(expectedVersion);
    expect(stored?.updatedAt.toIsoString()).toBe(expectedUpdatedAtIso);
  }

  public thenRepositoryHasCount(expectedCount: number): void {
    expect(this.levelRepository.allStored()).toHaveLength(expectedCount);
  }

  public thenFoundGameMatches(expectedGameId: string, expectedMode: 'ENDLESS' | 'LEVELS'): void {
    expect(this.thrownError).toBeUndefined();
    const result = this.output as FindGameOutput;
    expect(result.gameId.value).toBe(expectedGameId);
    expect(result.mode.value).toBe(expectedMode);
    expect(result.statsConfig.rankingOrder.length).toBeGreaterThan(0);
  }

  public thenFoundLevelIdsAre(expectedIds: readonly string[]): void {
    expect(this.thrownError).toBeUndefined();
    const ids = this.output as readonly LevelId[];
    expect(ids.map((id) => id.value)).toEqual(expectedIds);
  }

  public thenFoundGamesOfLevelsAre(expected: readonly (readonly [string, string])[]): void {
    expect(this.thrownError).toBeUndefined();
    const pairs = this.output as readonly GameOfLevel[];
    expect(pairs.map((pair) => [pair.levelId.value, pair.gameId.value])).toEqual(expected);
  }

  public thenFailedWithCode(expectedCode: string, expectedField?: string): void {
    expect(this.thrownError).toBeInstanceOf(DomainError);
    const error = this.thrownError as DomainError;
    expect(error.code()).toBe(expectedCode);
    if (expectedField !== undefined) {
      expect(error.details().some((detail) => detail.field === expectedField)).toBe(true);
    }
  }

  private async capture(action: () => Promise<unknown>): Promise<void> {
    this.output = undefined;
    this.thrownError = undefined;
    try {
      this.output = await action();
    } catch (error: unknown) {
      this.thrownError = error;
    }
  }
}
