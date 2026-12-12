import { Prisma, PrismaClient } from '@prisma/client';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import {
  HexaFitLevelValidator,
  HexaSortLevelValidator,
  LevelDocument,
  LevelDocumentObject,
  LevelValidatorRegistry,
} from '../src/modules/levels/domain';
import { AccountValidationError } from '../src/modules/accounts/domain/account-errors';
import { Email } from '../src/modules/accounts/domain/email';
import { PlainPassword } from '../src/modules/accounts/domain/plain-password';
import { UserAccount } from '../src/modules/accounts/domain/user-account';
import { Username } from '../src/modules/accounts/domain/username';
import { Argon2PasswordHasher } from '../src/modules/accounts/frameworks/security/argon2-password-hasher';
import { UuidIdGenerator } from '../src/modules/accounts/frameworks/security/uuid-id-generator';
import { PrismaUserRepository } from '../src/modules/accounts/interface-adapters/repositories/prisma-user.repository';

export interface StatRuleConfig {
  readonly required: boolean;
  readonly min: number;
  readonly max?: number;
}

export interface RankingCriterionConfig {
  readonly key: string;
  readonly direction: 'ASC' | 'DESC';
}

export interface VariantStatsConfigData {
  readonly allowedStats: Readonly<Record<string, StatRuleConfig>>;
  readonly rankingOrder: readonly RankingCriterionConfig[];
  readonly mergeTieBreakers: readonly RankingCriterionConfig[];
  readonly globalRankingOrder?: readonly RankingCriterionConfig[];
}

export interface GameSeedEntry {
  readonly gameId: string;
  readonly name: string;
  readonly progressMode: 'ENDLESS' | 'LEVELS';
  readonly statsConfig: VariantStatsConfigData;
}

interface LevelFileDocument {
  readonly levelId: string;
  readonly gameId: string;
  readonly number: number;
  readonly version: number;
  readonly [key: string]: unknown;
}

export interface SeedOptions {
  readonly levelsDir?: string;
  readonly env?: NodeJS.ProcessEnv;
  readonly now?: Date;
}

export interface SeedSummary {
  readonly gamesUpserted: number;
  readonly levelsScanned: number;
  readonly levelsWritten: number;
  readonly adminCreated: boolean;
}

export const GAME_CATALOG_SEED: readonly GameSeedEntry[] = [
  {
    gameId: 'hexa-lines',
    name: 'Hexa Lines',
    progressMode: 'ENDLESS',
    statsConfig: {
      allowedStats: {
        score: { required: true, min: 0 },
      },
      rankingOrder: [{ key: 'score', direction: 'DESC' }],
      mergeTieBreakers: [],
    },
  },
  {
    gameId: 'hexa-merge',
    name: 'Hexa Merge',
    progressMode: 'ENDLESS',
    statsConfig: {
      allowedStats: {
        score: { required: true, min: 0 },
      },
      rankingOrder: [{ key: 'score', direction: 'DESC' }],
      mergeTieBreakers: [],
    },
  },
  {
    gameId: 'hexa-fit',
    name: 'Hexa Fit',
    progressMode: 'LEVELS',
    statsConfig: {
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
    },
  },
  {
    gameId: 'hexa-sort',
    name: 'Hexa Sort',
    progressMode: 'LEVELS',
    statsConfig: {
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
    },
  },
];

interface AdminSeedConfig {
  readonly email: Email;
  readonly username: Username;
  readonly password: PlainPassword;
}

/** Builds the admin credentials with the value objects of `accounts`, so the seed and the API share their rules. */
function readAdminSeedConfig(env: NodeJS.ProcessEnv): AdminSeedConfig {
  const variables = ['ADMIN_EMAIL', 'ADMIN_USERNAME', 'ADMIN_PASSWORD'] as const;
  const missing = variables.filter((name) => !env[name]?.trim());
  if (missing.length > 0) {
    throw new Error(
      `Missing required admin seed environment variable(s): ${missing.join(', ')}. ` +
        'Configure them in .env or CI secrets (never hardcode credentials).',
    );
  }

  const problems: string[] = [];
  const build = <T>(name: (typeof variables)[number], create: () => T): T | undefined => {
    try {
      return create();
    } catch (error: unknown) {
      const reason =
        error instanceof AccountValidationError
          ? error
              .details()
              .map((detail) => detail.issue)
              .join('; ')
          : String(error);
      problems.push(`${name}: ${reason}`);
      return undefined;
    }
  };
  // The password is not trimmed: it is the secret exactly as configured.
  const email = build('ADMIN_EMAIL', () => Email.create(env.ADMIN_EMAIL as string));
  const username = build('ADMIN_USERNAME', () =>
    Username.create((env.ADMIN_USERNAME as string).trim()),
  );
  const password = build('ADMIN_PASSWORD', () =>
    PlainPassword.create(env.ADMIN_PASSWORD as string),
  );

  if (problems.length > 0 || !email || !username || !password) {
    throw new Error(`Invalid admin seed environment variable(s): ${problems.join(' | ')}`);
  }
  return { email, username, password };
}

function isLevelFileDocument(value: unknown): value is LevelFileDocument {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const record = value as Record<string, unknown>;
  return (
    typeof record.levelId === 'string' &&
    typeof record.gameId === 'string' &&
    typeof record.number === 'number' &&
    Number.isInteger(record.number) &&
    record.number >= 1 &&
    typeof record.version === 'number' &&
    Number.isInteger(record.version) &&
    record.version >= 1
  );
}

function loadLevelFiles(levelsDir: string): LevelFileDocument[] {
  if (!existsSync(levelsDir)) {
    throw new Error(`Levels directory not found: ${levelsDir}`);
  }

  const documents: LevelFileDocument[] = [];
  const variantDirs = readdirSync(levelsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();

  for (const variantDir of variantDirs) {
    const fullVariantDir = path.join(levelsDir, variantDir);
    const jsonFiles = readdirSync(fullVariantDir, { withFileTypes: true })
      .filter((entry) => entry.isFile() && entry.name.endsWith('.json'))
      .map((entry) => entry.name)
      .sort();

    for (const fileName of jsonFiles) {
      const filePath = path.join(fullVariantDir, fileName);
      const parsed: unknown = JSON.parse(readFileSync(filePath, 'utf8'));
      if (!isLevelFileDocument(parsed)) {
        throw new Error(`Invalid level file structure: ${filePath}`);
      }
      documents.push(parsed);
    }
  }

  return documents;
}

async function seedGames(prisma: PrismaClient): Promise<number> {
  for (const game of GAME_CATALOG_SEED) {
    const statsConfigJson = game.statsConfig as unknown as Prisma.InputJsonValue;
    await prisma.game.upsert({
      where: { gameId: game.gameId },
      create: {
        gameId: game.gameId,
        name: game.name,
        progressMode: game.progressMode,
        statsConfig: statsConfigJson,
      },
      update: {
        name: game.name,
        progressMode: game.progressMode,
        statsConfig: statsConfigJson,
      },
    });
  }
  return GAME_CATALOG_SEED.length;
}

async function seedLevels(
  prisma: PrismaClient,
  levelsDir: string,
  now: Date,
): Promise<{ readonly scanned: number; readonly written: number }> {
  const levels = loadLevelFiles(levelsDir);
  const registry = new LevelValidatorRegistry([
    new HexaFitLevelValidator(),
    new HexaSortLevelValidator(),
  ]);
  let written = 0;

  for (const level of levels) {
    // The variant's validator computes the key that the database keeps unique (API-08).
    const document = LevelDocument.create(level as unknown as LevelDocumentObject);
    const uniquePayloadKey = registry.validatorFor(document.gameId).uniquePayloadKey(document);
    // Only overwrite a stored level when the file carries a strictly greater version (ADR-0004).
    const affected = await prisma.$executeRaw`
      INSERT INTO "levels" ("level_id", "game_id", "number", "version", "definition", "unique_payload_key", "updated_at")
      VALUES (${level.levelId}, ${level.gameId}, ${level.number}, ${level.version}, ${JSON.stringify(level)}::jsonb, ${uniquePayloadKey}, ${now})
      ON CONFLICT ("level_id") DO UPDATE
      SET "game_id" = EXCLUDED."game_id",
          "number" = EXCLUDED."number",
          "version" = EXCLUDED."version",
          "definition" = EXCLUDED."definition",
          "unique_payload_key" = EXCLUDED."unique_payload_key",
          "updated_at" = EXCLUDED."updated_at"
      WHERE "levels"."version" < EXCLUDED."version"
    `;
    written += Number(affected);
  }

  return { scanned: levels.length, written };
}

async function seedAdminUser(
  prisma: PrismaClient,
  env: NodeJS.ProcessEnv,
  now: Date,
): Promise<boolean> {
  const admin = readAdminSeedConfig(env);
  const users = new PrismaUserRepository(prisma);

  // An existing admin is never touched, so the seed can run on every deploy and keeps the password.
  if (await users.existsByEmail(admin.email)) {
    return false;
  }

  const passwordHash = await new Argon2PasswordHasher().hash(admin.password);
  await users.save(
    UserAccount.createAdmin({
      userId: new UuidIdGenerator().nextUserId(),
      email: admin.email,
      username: admin.username,
      passwordHash,
      now,
    }),
  );

  return true;
}

export async function seedDatabase(
  prisma: PrismaClient,
  options: SeedOptions = {},
): Promise<SeedSummary> {
  const levelsDir = options.levelsDir ?? path.resolve(__dirname, '..', 'levels');
  const env = options.env ?? process.env;
  const now = options.now ?? new Date();

  const gamesUpserted = await seedGames(prisma);
  const levelResult = await seedLevels(prisma, levelsDir, now);
  const adminCreated = await seedAdminUser(prisma, env, now);

  return {
    gamesUpserted,
    levelsScanned: levelResult.scanned,
    levelsWritten: levelResult.written,
    adminCreated,
  };
}

async function main(): Promise<void> {
  const envFilePath = path.resolve(__dirname, '..', '.env');
  if (existsSync(envFilePath) && typeof process.loadEnvFile === 'function') {
    process.loadEnvFile(envFilePath);
  }

  const prisma = new PrismaClient();
  try {
    const summary = await seedDatabase(prisma);
    console.log(
      `Seed completed: ${summary.gamesUpserted} games, ` +
        `${summary.levelsWritten}/${summary.levelsScanned} levels written, ` +
        `admin ${summary.adminCreated ? 'created' : 'already present'}.`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  main().catch((error: unknown) => {
    console.error('Database seed failed:', error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
