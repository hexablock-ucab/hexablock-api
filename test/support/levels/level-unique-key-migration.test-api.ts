import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PGliteTestDatabase } from '../pglite-database';

const MIGRATION_DIR = path.resolve(
  __dirname,
  '..',
  '..',
  '..',
  'prisma',
  'migrations',
  '20261211000000_level_unique_payload_key',
);

function statementsOf(file: string): readonly string[] {
  const sql = readFileSync(path.join(MIGRATION_DIR, file), 'utf8')
    .split('\n')
    .filter((line) => !line.trim().startsWith('--'))
    .join('\n');
  return sql
    .split(';')
    .map((statement) => statement.trim())
    .filter((statement) => statement.length > 0);
}

export class LevelUniqueKeyMigrationTestApi {
  private constructor(private readonly database: PGliteTestDatabase) {}

  public static async start(): Promise<LevelUniqueKeyMigrationTestApi> {
    return new LevelUniqueKeyMigrationTestApi(await PGliteTestDatabase.start());
  }

  public async close(): Promise<void> {
    await this.database.stop();
  }

  public async givenStoredHexaSortLevelWithoutKey(levelId: string, seed: number): Promise<void> {
    const definition = { payload: { tray: { seed } } };
    await this.database.prisma.$executeRawUnsafe(
      `INSERT INTO "games" ("game_id", "name", "progress_mode", "stats_config")
       VALUES ('hexa-sort', 'Hexa Sort', 'LEVELS', '{}'::jsonb) ON CONFLICT DO NOTHING`,
    );
    await this.database.prisma.$executeRawUnsafe(
      `INSERT INTO "levels" ("level_id", "game_id", "number", "version", "definition", "updated_at")
       VALUES ('${levelId}', 'hexa-sort', 1, 1, '${JSON.stringify(definition)}'::jsonb, now())`,
    );
  }

  public async whenRevertingTheMigration(): Promise<void> {
    for (const statement of statementsOf('down.sql')) {
      await this.database.prisma.$executeRawUnsafe(statement);
    }
  }

  public async whenApplyingTheMigration(): Promise<void> {
    for (const statement of statementsOf('migration.sql')) {
      await this.database.prisma.$executeRawUnsafe(statement);
    }
  }

  public async thenColumnAndIndexDoNotExist(): Promise<void> {
    const columns = await this.database.prisma.$queryRaw<{ n: number }[]>`
      SELECT count(*)::int AS n FROM information_schema.columns
      WHERE table_name = 'levels' AND column_name = 'unique_payload_key'
    `;
    const indexes = await this.database.prisma.$queryRaw<{ n: number }[]>`
      SELECT count(*)::int AS n FROM pg_indexes WHERE indexname = 'levels_game_id_unique_payload_key_key'
    `;
    expect(columns[0].n).toBe(0);
    expect(indexes[0].n).toBe(0);
  }

  public async thenStoredKeyIs(levelId: string, expectedKey: string): Promise<void> {
    const rows = await this.database.prisma.$queryRaw<{ key: string | null }[]>`
      SELECT "unique_payload_key" AS key FROM "levels" WHERE "level_id" = ${levelId}
    `;
    expect(rows).toEqual([{ key: expectedKey }]);
  }
}
