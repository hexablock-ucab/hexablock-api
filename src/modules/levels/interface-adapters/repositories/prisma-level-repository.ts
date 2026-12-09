import { Prisma, PrismaClient } from '@prisma/client';
import { GameId, LevelId, LevelNotFoundError } from '../../../../shared/domain';
import { GameOfLevel, LevelRepository, ListLevelsFilter } from '../../application';
import {
  LevelAlreadyExistsError,
  LevelDefinition,
  LevelVersionNotGreaterError,
} from '../../domain';
import { LevelPersistenceMapper } from '../mappers/level-persistence.mapper';

function extractUniqueConstraintTarget(error: unknown): string | null {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
    const target = error.meta?.target;
    if (Array.isArray(target)) {
      return target.map(String).join(',');
    }
    if (typeof target === 'string') {
      return target;
    }
    return '';
  }

  if (typeof error === 'object' && error !== null) {
    const record = error as { readonly code?: unknown; readonly constraint?: unknown };
    if (record.code === '23505') {
      return typeof record.constraint === 'string' ? record.constraint : '';
    }
  }

  return null;
}

export class PrismaLevelRepository implements LevelRepository {
  constructor(private readonly prisma: PrismaClient) {}

  public async findById(levelId: LevelId): Promise<LevelDefinition | null> {
    const row = await this.prisma.level.findUnique({
      where: { levelId: levelId.value },
    });

    return row ? LevelPersistenceMapper.levelToDomain(row) : null;
  }

  public async findByGameId(gameId: GameId): Promise<readonly LevelDefinition[]> {
    const rows = await this.prisma.level.findMany({
      where: { gameId: gameId.value },
      orderBy: { number: 'asc' },
    });

    return rows.map((row) => LevelPersistenceMapper.levelToDomain(row));
  }

  public async findGameOfEachLevel(): Promise<readonly GameOfLevel[]> {
    const rows = await this.prisma.level.findMany({
      select: { levelId: true, gameId: true },
      orderBy: { levelId: 'asc' },
    });

    return rows.map((row) => ({
      levelId: LevelId.restore(row.levelId),
      gameId: GameId.restore(row.gameId),
    }));
  }

  public async findAll(filter: ListLevelsFilter): Promise<readonly LevelDefinition[]> {
    const where: Prisma.LevelWhereInput = {};
    if (filter.gameId !== undefined) {
      where.gameId = filter.gameId.value;
    }
    if (filter.updatedAfter !== undefined) {
      where.updatedAt = { gte: filter.updatedAfter.toDate() };
    }

    const rows = await this.prisma.level.findMany({
      where,
      orderBy: [{ gameId: 'asc' }, { number: 'asc' }],
    });

    return rows.map((row) => LevelPersistenceMapper.levelToDomain(row));
  }

  public async create(level: LevelDefinition): Promise<void> {
    try {
      await this.prisma.level.create({
        data: {
          levelId: level.levelId.value,
          gameId: level.gameId.value,
          number: level.number.value,
          version: level.version.value,
          definition: level.document.toPlainObject() as unknown as Prisma.InputJsonValue,
          updatedAt: level.updatedAt.toDate(),
        },
      });
    } catch (error: unknown) {
      const target = extractUniqueConstraintTarget(error);
      if (target !== null) {
        if (target.includes('number')) {
          throw LevelAlreadyExistsError.forGameAndNumber(level.gameId.value, level.number.value);
        }
        throw LevelAlreadyExistsError.forLevelId(level.levelId.value);
      }
      throw error;
    }
  }

  public async update(level: LevelDefinition): Promise<void> {
    // Atomic version guard prevents concurrent ADMIN updates from regressing or overwriting (docs/domain-model.md §4.2).
    const affected = await this.prisma.$executeRaw`
      UPDATE "levels"
      SET "version" = ${level.version.value},
          "definition" = ${JSON.stringify(level.document.toPlainObject())}::jsonb,
          "updated_at" = ${level.updatedAt.toDate()}
      WHERE "level_id" = ${level.levelId.value}
        AND "version" < ${level.version.value}
    `;

    if (Number(affected) === 0) {
      const current = await this.prisma.level.findUnique({
        where: { levelId: level.levelId.value },
        select: { version: true },
      });

      if (!current) {
        throw new LevelNotFoundError(level.levelId.value);
      }

      throw new LevelVersionNotGreaterError(current.version, level.version.value);
    }
  }
}
