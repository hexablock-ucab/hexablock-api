import argon2 from 'argon2';
import { randomUUID } from 'node:crypto';
import { GAME_CATALOG_SEED, seedDatabase, SeedSummary } from '../../prisma/seed';
import { PGliteTestDatabase } from './pglite-database';

export interface AdminSeedTestCredentials {
  readonly email: string;
  readonly username: string;
  readonly password: string;
}

interface SeedDatabaseSnapshot {
  readonly games: Awaited<ReturnType<PGliteTestDatabase['prisma']['game']['findMany']>>;
  readonly levels: Awaited<ReturnType<PGliteTestDatabase['prisma']['level']['findMany']>>;
  readonly users: Awaited<ReturnType<PGliteTestDatabase['prisma']['user']['findMany']>>;
}

export class DatabasePrismaTestApi {
  private readonly database: PGliteTestDatabase;
  private tableNames: string[] = [];
  private indexNames: string[] = [];
  private constraintRejections: Record<string, boolean> = {};
  private firstSeedSummary: SeedSummary | undefined;
  private secondSeedSummary: SeedSummary | undefined;
  private snapshotAfterFirstSeed: SeedDatabaseSnapshot | undefined;
  private snapshotAfterSecondSeed: SeedDatabaseSnapshot | undefined;
  private seedError: unknown;
  private storedLevelVersion: number | undefined;

  private constructor(database: PGliteTestDatabase) {
    this.database = database;
  }

  public static forDatabase(database: PGliteTestDatabase): DatabasePrismaTestApi {
    return new DatabasePrismaTestApi(database);
  }

  public async givenCleanTables(): Promise<this> {
    await this.database.resetTables();
    return this;
  }

  public async givenSeededDatabase(
    credentials: AdminSeedTestCredentials,
    now = new Date('2026-12-03T12:00:00.000Z'),
  ): Promise<this> {
    this.firstSeedSummary = await seedDatabase(this.database.prisma, {
      env: {
        ADMIN_EMAIL: credentials.email,
        ADMIN_USERNAME: credentials.username,
        ADMIN_PASSWORD: credentials.password,
      },
      now,
    });
    return this;
  }

  public async givenStoredLevelVersionIsRaised(levelId: string, version: number): Promise<this> {
    await this.database.prisma.level.update({
      where: { levelId },
      data: { version },
    });
    return this;
  }

  public async whenSchemaCatalogIsInspected(): Promise<void> {
    const tables = await this.database.prisma.$queryRaw<Array<{ tablename: string }>>`
      SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename ASC
    `;
    const indexes = await this.database.prisma.$queryRaw<Array<{ indexname: string }>>`
      SELECT indexname FROM pg_indexes WHERE schemaname = 'public' ORDER BY indexname ASC
    `;
    this.tableNames = tables.map((row) => row.tablename);
    this.indexNames = indexes.map((row) => row.indexname);
  }

  public async whenInvalidRowsAndViolationsAreAttempted(): Promise<void> {
    const prisma = this.database.prisma;
    const now = new Date('2026-12-03T12:00:00.000Z');
    const validUserId = randomUUID();

    // Seed valid parent rows for FK / duplicate checks.
    await prisma.game.create({
      data: {
        gameId: 'hexa-lines',
        name: 'Hexa Lines',
        progressMode: 'ENDLESS',
        statsConfig: { allowedStats: { score: { required: true, min: 0 } } },
      },
    });
    await prisma.game.create({
      data: {
        gameId: 'hexa-fit',
        name: 'Hexa Fit',
        progressMode: 'LEVELS',
        statsConfig: { allowedStats: { stars: { required: true, min: 1, max: 3 } } },
      },
    });
    await prisma.user.create({
      data: {
        userId: validUserId,
        email: 'player@example.com',
        username: 'Hexa_Master',
        passwordHash: '$argon2id$v=19$m=65536,t=3,p=4$testplaceholderhash',
        role: 'PLAYER',
        createdAt: now,
      },
    });
    await prisma.level.create({
      data: {
        levelId: 'hexa-fit-001',
        gameId: 'hexa-fit',
        number: 1,
        version: 1,
        definition: { levelId: 'hexa-fit-001' },
        updatedAt: now,
      },
    });

    this.constraintRejections = {
      invalidGameId: await this.rejects(
        () =>
          prisma.$executeRaw`
          INSERT INTO "games" ("game_id", "name", "progress_mode", "stats_config")
          VALUES ('INVALID_ID', 'Bad', 'ENDLESS', '{}'::jsonb)
        `,
      ),
      invalidProgressMode: await this.rejects(
        () =>
          prisma.$executeRaw`
          INSERT INTO "games" ("game_id", "name", "progress_mode", "stats_config")
          VALUES ('hexa-bad', 'Bad', 'ARCADE', '{}'::jsonb)
        `,
      ),
      nonObjectStatsConfig: await this.rejects(
        () =>
          prisma.$executeRaw`
          INSERT INTO "games" ("game_id", "name", "progress_mode", "stats_config")
          VALUES ('hexa-arr', 'Bad', 'ENDLESS', '[]'::jsonb)
        `,
      ),
      uppercaseEmail: await this.rejects(
        () =>
          prisma.$executeRaw`
          INSERT INTO "users" ("user_id", "email", "username", "password_hash", "role", "created_at")
          VALUES (${randomUUID()}::uuid, 'Upper@Example.com', 'upper_user', 'hash', 'PLAYER', ${now})
        `,
      ),
      invalidRole: await this.rejects(
        () =>
          prisma.$executeRaw`
          INSERT INTO "users" ("user_id", "email", "username", "password_hash", "role", "created_at")
          VALUES (${randomUUID()}::uuid, 'role@example.com', 'role_user', 'hash', 'SUPERADMIN', ${now})
        `,
      ),
      caseInsensitiveDuplicateUsername: await this.rejects(
        () =>
          prisma.$executeRaw`
          INSERT INTO "users" ("user_id", "email", "username", "password_hash", "role", "created_at")
          VALUES (${randomUUID()}::uuid, 'other@example.com', 'hexa_master', 'hash', 'PLAYER', ${now})
        `,
      ),
      nonPositiveLevelNumber: await this.rejects(
        () =>
          prisma.$executeRaw`
          INSERT INTO "levels" ("level_id", "game_id", "number", "version", "definition", "updated_at")
          VALUES ('hexa-fit-000', 'hexa-fit', 0, 1, '{}'::jsonb, ${now})
        `,
      ),
      nonPositiveLevelVersion: await this.rejects(
        () =>
          prisma.$executeRaw`
          INSERT INTO "levels" ("level_id", "game_id", "number", "version", "definition", "updated_at")
          VALUES ('hexa-fit-002', 'hexa-fit', 2, 0, '{}'::jsonb, ${now})
        `,
      ),
      nonObjectGameProgressStats: await this.rejects(
        () =>
          prisma.$executeRaw`
          INSERT INTO "game_progress" ("user_id", "game_id", "stats", "achieved_at", "updated_at")
          VALUES (${validUserId}::uuid, 'hexa-lines', '"bad"'::jsonb, ${now}, ${now})
        `,
      ),
      nonObjectLevelProgressStats: await this.rejects(
        () =>
          prisma.$executeRaw`
          INSERT INTO "level_progress" ("user_id", "level_id", "stats", "achieved_at", "updated_at")
          VALUES (${validUserId}::uuid, 'hexa-fit-001', '[1,2]'::jsonb, ${now}, ${now})
        `,
      ),
      restrictDeleteReferencedGame: await this.rejects(
        () => prisma.$executeRaw`DELETE FROM "games" WHERE "game_id" = 'hexa-fit'`,
      ),
    };
  }

  public async whenSeedRunsTwice(credentials: AdminSeedTestCredentials): Promise<void> {
    const env: NodeJS.ProcessEnv = {
      ADMIN_EMAIL: credentials.email,
      ADMIN_USERNAME: credentials.username,
      ADMIN_PASSWORD: credentials.password,
    };

    this.firstSeedSummary = await seedDatabase(this.database.prisma, {
      env,
      now: new Date('2026-12-03T12:00:00.000Z'),
    });
    this.snapshotAfterFirstSeed = await this.captureSeedSnapshot();

    this.secondSeedSummary = await seedDatabase(this.database.prisma, {
      env,
      now: new Date('2026-12-03T13:00:00.000Z'),
    });
    this.snapshotAfterSecondSeed = await this.captureSeedSnapshot();
  }

  public async whenSeedRunsAgainAndLevelIsRead(
    credentials: AdminSeedTestCredentials,
    levelId: string,
  ): Promise<void> {
    this.secondSeedSummary = await seedDatabase(this.database.prisma, {
      env: {
        ADMIN_EMAIL: credentials.email,
        ADMIN_USERNAME: credentials.username,
        ADMIN_PASSWORD: credentials.password,
      },
      now: new Date('2026-12-03T14:00:00.000Z'),
    });
    const level = await this.database.prisma.level.findUnique({ where: { levelId } });
    this.storedLevelVersion = level?.version;
  }

  public async whenSeedRunsWithoutAdminEnv(): Promise<void> {
    this.seedError = undefined;
    try {
      await seedDatabase(this.database.prisma, {
        env: {},
        now: new Date('2026-12-03T12:00:00.000Z'),
      });
    } catch (error: unknown) {
      this.seedError = error;
    }
  }

  public thenAllTablesAndIndexesExist(): void {
    expect(this.tableNames).toEqual(
      expect.arrayContaining(['games', 'users', 'levels', 'game_progress', 'level_progress']),
    );
    expect(this.indexNames).toEqual(
      expect.arrayContaining([
        'games_pkey',
        'users_pkey',
        'users_email_key',
        'users_username_lower_key',
        'levels_pkey',
        'levels_game_id_number_key',
        'levels_game_id_updated_at_idx',
        'levels_updated_at_idx',
        'game_progress_pkey',
        'game_progress_ranking_idx',
        'level_progress_pkey',
        'level_progress_ranking_idx',
      ]),
    );
  }

  public thenAllDatabaseConstraintsEnforcedIntegrity(): void {
    expect(this.constraintRejections).toEqual({
      invalidGameId: true,
      invalidProgressMode: true,
      nonObjectStatsConfig: true,
      uppercaseEmail: true,
      invalidRole: true,
      caseInsensitiveDuplicateUsername: true,
      nonPositiveLevelNumber: true,
      nonPositiveLevelVersion: true,
      nonObjectGameProgressStats: true,
      nonObjectLevelProgressStats: true,
      restrictDeleteReferencedGame: true,
    });
  }

  public async thenDatabaseContainsIdempotentSeedState(
    credentials: AdminSeedTestCredentials,
  ): Promise<void> {
    expect(this.firstSeedSummary).toEqual({
      gamesUpserted: 4,
      levelsScanned: 25,
      levelsWritten: 25,
      adminCreated: true,
    });
    expect(this.secondSeedSummary).toEqual({
      gamesUpserted: 4,
      levelsScanned: 25,
      levelsWritten: 0,
      adminCreated: false,
    });
    expect(this.snapshotAfterSecondSeed).toEqual(this.snapshotAfterFirstSeed);

    const games = await this.database.prisma.game.findMany({ orderBy: { gameId: 'asc' } });
    expect(games).toHaveLength(4);
    for (const expected of GAME_CATALOG_SEED) {
      const found = games.find((g) => g.gameId === expected.gameId);
      expect(found?.progressMode).toBe(expected.progressMode);
      expect(found?.statsConfig).toEqual(expected.statsConfig);
    }

    const levels = await this.database.prisma.level.findMany();
    expect(levels).toHaveLength(25);
    expect(levels.filter((l) => l.gameId === 'hexa-fit')).toHaveLength(15);
    expect(levels.filter((l) => l.gameId === 'hexa-sort')).toHaveLength(10);

    const users = await this.database.prisma.user.findMany();
    expect(users).toHaveLength(1);
    expect(users[0].email).toBe(credentials.email.toLowerCase());
    expect(users[0].username).toBe(credentials.username);
    expect(users[0].role).toBe('ADMIN');
    expect(users[0].passwordHash.startsWith('$argon2id$')).toBe(true);
    expect(await argon2.verify(users[0].passwordHash, credentials.password)).toBe(true);
  }

  public thenStoredLevelVersionRemained(expectedVersion: number): void {
    expect(this.secondSeedSummary?.levelsWritten).toBe(0);
    expect(this.storedLevelVersion).toBe(expectedVersion);
  }

  public async whenSeedRunsAgainWithPassword(
    password: string,
    credentials: AdminSeedTestCredentials,
  ): Promise<void> {
    this.secondSeedSummary = await seedDatabase(this.database.prisma, {
      env: {
        ADMIN_EMAIL: credentials.email,
        ADMIN_USERNAME: credentials.username,
        ADMIN_PASSWORD: password,
      },
      now: new Date('2026-12-03T15:00:00.000Z'),
    });
  }

  public async whenSeedRunsWithAdmin(credentials: AdminSeedTestCredentials): Promise<void> {
    this.seedError = undefined;
    try {
      await seedDatabase(this.database.prisma, {
        env: {
          ADMIN_EMAIL: credentials.email,
          ADMIN_USERNAME: credentials.username,
          ADMIN_PASSWORD: credentials.password,
        },
        now: new Date('2026-12-03T12:00:00.000Z'),
      });
    } catch (error: unknown) {
      this.seedError = error;
    }
  }

  public async thenAdminPasswordHashIsUnchanged(
    credentials: AdminSeedTestCredentials,
  ): Promise<void> {
    expect(this.secondSeedSummary?.adminCreated).toBe(false);
    const users = await this.database.prisma.user.findMany();
    expect(users).toHaveLength(1);
    expect(await argon2.verify(users[0].passwordHash, credentials.password)).toBe(true);
  }

  public thenSeedFailedMentioning(variables: readonly string[]): Promise<void> {
    expect(this.seedError).toBeInstanceOf(Error);
    for (const variable of variables) {
      expect((this.seedError as Error).message).toContain(variable);
    }
    return Promise.resolve();
  }

  public thenMissingAdminEnvErrorWasThrown(): void {
    expect(this.seedError).toBeInstanceOf(Error);
    const message = (this.seedError as Error).message;
    expect(message).toContain('ADMIN_EMAIL');
    expect(message).toContain('ADMIN_USERNAME');
    expect(message).toContain('ADMIN_PASSWORD');
  }

  private async captureSeedSnapshot(): Promise<SeedDatabaseSnapshot> {
    const [games, levels, users] = await Promise.all([
      this.database.prisma.game.findMany({ orderBy: { gameId: 'asc' } }),
      this.database.prisma.level.findMany({ orderBy: { levelId: 'asc' } }),
      this.database.prisma.user.findMany({ orderBy: { email: 'asc' } }),
    ]);
    return { games, levels, users };
  }

  private async rejects(operation: () => Promise<unknown>): Promise<boolean> {
    try {
      await operation();
      return false;
    } catch {
      return true;
    }
  }
}
