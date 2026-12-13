import { Game as PrismaGameRow, Level as PrismaLevelRow } from '@prisma/client';
import {
  GameId,
  LevelId,
  ProgressMode,
  Timestamp,
  VariantStatsConfig,
} from '../../../../shared/domain';
import {
  Game,
  GameName,
  LevelDefinition,
  LevelDocument,
  LevelDocumentObject,
  LevelNumber,
  LevelVersion,
} from '../../domain';

export class LevelPersistenceMapper {
  public static gameToDomain(row: PrismaGameRow): Game {
    return Game.restore({
      gameId: GameId.restore(row.gameId),
      name: GameName.restore(row.name),
      mode: ProgressMode.restore(row.progressMode),
      statsConfig: VariantStatsConfig.restore(row.statsConfig),
    });
  }

  public static levelToDomain(row: PrismaLevelRow): LevelDefinition {
    return LevelDefinition.restore({
      levelId: LevelId.restore(row.levelId),
      gameId: GameId.restore(row.gameId),
      number: LevelNumber.restore(row.number),
      version: LevelVersion.restore(row.version),
      document: LevelDocument.restore(row.definition as unknown as LevelDocumentObject),
      uniquePayloadKey: row.uniquePayloadKey,
      updatedAt: Timestamp.fromDate(row.updatedAt),
    });
  }
}
