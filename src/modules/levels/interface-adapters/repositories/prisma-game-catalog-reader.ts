import { PrismaClient } from '@prisma/client';
import { GameId } from '../../../../shared/domain';
import { GameCatalogReader } from '../../application';
import { Game } from '../../domain';
import { LevelPersistenceMapper } from '../mappers/level-persistence.mapper';

export class PrismaGameCatalogReader implements GameCatalogReader {
  constructor(private readonly prisma: PrismaClient) {}

  public async findById(gameId: GameId): Promise<Game | null> {
    const row = await this.prisma.game.findUnique({
      where: { gameId: gameId.value },
    });

    return row ? LevelPersistenceMapper.gameToDomain(row) : null;
  }
}
