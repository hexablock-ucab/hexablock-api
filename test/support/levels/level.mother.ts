import {
  GameId,
  LevelId,
  ProgressMode,
  Timestamp,
  VariantStatsConfig,
  VariantStatsConfigProps,
} from '../../../src/shared/domain';
import {
  Game,
  GameName,
  LevelDefinition,
  LevelDocument,
  LevelDocumentObject,
  LevelNumber,
  LevelVersion,
} from '../../../src/modules/levels/domain';

export class LevelMother {
  public static readonly DEFAULT_NOW = '2026-12-03T12:00:00.000Z';

  public static endlessStatsConfigProps(): VariantStatsConfigProps {
    return {
      allowedStats: {
        score: { required: true, min: 0 },
      },
      rankingOrder: [{ key: 'score', direction: 'DESC' }],
      mergeTieBreakers: [],
    };
  }

  public static hexaFitStatsConfigProps(): VariantStatsConfigProps {
    return {
      allowedStats: {
        stars: { required: true, min: 1, max: 3 },
        moves: { required: true, min: 1 },
        seconds: { required: true, min: 0 },
      },
      rankingOrder: [
        { key: 'stars', direction: 'DESC' },
        { key: 'moves', direction: 'ASC' },
        { key: 'seconds', direction: 'ASC' },
      ],
      mergeTieBreakers: [],
      globalRankingOrder: [
        { key: 'stars', direction: 'DESC' },
        { key: 'levelsCompleted', direction: 'DESC' },
        { key: 'moves', direction: 'ASC' },
        { key: 'seconds', direction: 'ASC' },
      ],
    };
  }

  public static hexaSortStatsConfigProps(): VariantStatsConfigProps {
    return {
      allowedStats: {
        stars: { required: true, min: 1, max: 3 },
        moves: { required: true, min: 1 },
        score: { required: false, min: 0 },
      },
      rankingOrder: [
        { key: 'stars', direction: 'DESC' },
        { key: 'moves', direction: 'ASC' },
      ],
      mergeTieBreakers: [{ key: 'score', direction: 'DESC' }],
      globalRankingOrder: [
        { key: 'stars', direction: 'DESC' },
        { key: 'levelsCompleted', direction: 'DESC' },
        { key: 'moves', direction: 'ASC' },
      ],
    };
  }

  public static hexaLinesGame(): Game {
    return Game.restore({
      gameId: GameId.create('hexa-lines'),
      name: GameName.create('Hexa Lines'),
      mode: ProgressMode.endless(),
      statsConfig: VariantStatsConfig.create(LevelMother.endlessStatsConfigProps()),
    });
  }

  public static hexaMergeGame(): Game {
    return Game.restore({
      gameId: GameId.create('hexa-merge'),
      name: GameName.create('Hexa Merge'),
      mode: ProgressMode.endless(),
      statsConfig: VariantStatsConfig.create(LevelMother.endlessStatsConfigProps()),
    });
  }

  public static hexaFitGame(): Game {
    return Game.restore({
      gameId: GameId.create('hexa-fit'),
      name: GameName.create('Hexa Fit'),
      mode: ProgressMode.levels(),
      statsConfig: VariantStatsConfig.create(LevelMother.hexaFitStatsConfigProps()),
    });
  }

  public static hexaSortGame(): Game {
    return Game.restore({
      gameId: GameId.create('hexa-sort'),
      name: GameName.create('Hexa Sort'),
      mode: ProgressMode.levels(),
      statsConfig: VariantStatsConfig.create(LevelMother.hexaSortStatsConfigProps()),
    });
  }

  public static allBuiltInGames(): readonly Game[] {
    return [
      LevelMother.hexaLinesGame(),
      LevelMother.hexaMergeGame(),
      LevelMother.hexaFitGame(),
      LevelMother.hexaSortGame(),
    ];
  }

  public static validHexaFitRaw(overrides: Partial<LevelDocumentObject> = {}): LevelDocumentObject {
    const number = overrides.number ?? 1;
    const padded = String(number).padStart(3, '0');
    return {
      formatVersion: 1,
      gameId: 'hexa-fit',
      levelId: `hexa-fit-${padded}`,
      number,
      version: 1,
      difficulty: 1,
      board: {
        topology: 'hex',
        shape: {
          kind: 'cells',
          cells: [
            [0, 0],
            [1, 0],
            [1, -1],
            [0, -1],
            [-1, 0],
            [-1, 1],
            [0, 1],
          ],
        },
      },
      payload: {
        pieces: [
          {
            cells: [
              [0, 0],
              [1, -1],
              [0, -1],
            ],
          },
          {
            cells: [
              [0, 0],
              [0, 1],
              [1, 1],
              [2, 0],
            ],
          },
        ],
        par: { moves: 5, seconds: 30 },
        solution: [
          { at: [0, 0], rotation: 1 },
          { at: [0, -1], rotation: 1 },
        ],
      },
      ...overrides,
    };
  }

  public static validHexaSortRaw(
    overrides: Partial<LevelDocumentObject> & { readonly seed?: number } = {},
  ): LevelDocumentObject {
    const { seed = 1001, ...rest } = overrides;
    const number = rest.number ?? 1;
    const padded = String(number).padStart(3, '0');
    return {
      formatVersion: 1,
      gameId: 'hexa-sort',
      levelId: `hexa-sort-${padded}`,
      number,
      version: 1,
      difficulty: 1,
      board: {
        topology: 'hex',
        shape: {
          kind: 'regular',
          radius: 2,
        },
      },
      payload: {
        goal: 1,
        tray: {
          seed,
          colors: ['red', 'cyan', 'green'],
          stackSize: { min: 1, max: 4 },
        },
        moveThresholds: [16, 11],
      },
      ...rest,
    };
  }

  public static hexaFitDefinition(
    overrides: Partial<LevelDocumentObject> = {},
    updatedAtIso = LevelMother.DEFAULT_NOW,
  ): LevelDefinition {
    const raw = LevelMother.validHexaFitRaw(overrides);
    const document = LevelDocument.restore(raw);
    return LevelDefinition.restore({
      levelId: LevelId.restore(raw.levelId),
      gameId: GameId.restore(raw.gameId),
      number: LevelNumber.restore(raw.number),
      version: LevelVersion.restore(raw.version),
      document,
      uniquePayloadKey: null,
      updatedAt: Timestamp.fromIsoString(updatedAtIso),
    });
  }

  public static hexaSortDefinition(
    overrides: Partial<LevelDocumentObject> & { readonly seed?: number } = {},
    updatedAtIso = LevelMother.DEFAULT_NOW,
  ): LevelDefinition {
    const raw = LevelMother.validHexaSortRaw(overrides);
    const seed = overrides.seed ?? 1001;
    const document = LevelDocument.restore(raw);
    return LevelDefinition.restore({
      levelId: LevelId.restore(raw.levelId),
      gameId: GameId.restore(raw.gameId),
      number: LevelNumber.restore(raw.number),
      version: LevelVersion.restore(raw.version),
      document,
      uniquePayloadKey: `seed:${seed}`,
      updatedAt: Timestamp.fromIsoString(updatedAtIso),
    });
  }
}
