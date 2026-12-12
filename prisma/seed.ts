import { Prisma, PrismaClient } from '@prisma/client';
import argon2 from 'argon2';
import { randomUUID } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import {
  HexaFitLevelValidator,
  HexaSortLevelValidator,
  LevelDocument,
  LevelDocumentObject,
  LevelValidatorRegistry,
} from '../src/modules/levels/domain';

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

const USERNAME_PATTERN = /^[A-Za-z0-9_]{3,30}$/;
const MIN_PASSWORD_LENGTH = 12;
const MAX_PASSWORD_LENGTH = 128;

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

function isValidEmail(email: string): boolean {
  if (email.length === 0 || email.length > 254) {
    return false;
  }
  const parts = email.split('@');
  return parts.length === 2 && parts[0].length > 0 && parts[1].length > 0;
}

function readAdminSeedConfig(env: NodeJS.ProcessEnv): {
  readonly email: string;
  readonly username: string;
  readonly password: string;
} {
  const missing: string[] = [];
  const rawEmail = env.ADMIN_EMAIL?.trim();
  const rawUsername = env.ADMIN_USERNAME?.trim();
  const rawPassword = env.ADMIN_PASSWORD;

  if (!rawEmail) missing.push('ADMIN_EMAIL');
  if (!rawUsername) missing.push('ADMIN_USERNAME');
  if (!rawPassword) missing.push('ADMIN_PASSWORD');

  if (missing.length > 0) {
    throw new Error(
      `Missing required admin seed environment variable(s): ${missing.join(', ')}. ` +
        'Configure them in .env or CI secrets (never hardcode credentials).',
    );
  }

  const email = (rawEmail as string).toLowerCase();
  const username = rawUsername as string;
  const password = rawPassword as string;

  if (!isValidEmail(email)) {
    throw new Error('ADMIN_EMAIL must be a valid email address (at most 254 characters).');
  }
  if (!USERNAME_PATTERN.test(username)) {
    throw new Error('ADMIN_USERNAME must match ^[A-Za-z0-9_]{3,30}$.');
  }
  if (password.length < MIN_PASSWORD_LENGTH || password.length > MAX_PASSWORD_LENGTH) {
    throw new Error(
      `ADMIN_PASSWORD must be between ${MIN_PASSWORD_LENGTH} and ${MAX_PASSWORD_LENGTH} characters (NFR-06b).`,
    );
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
  const existing = await prisma.user.findUnique({
    where: { email: admin.email },
    select: { userId: true },
  });

  if (existing) {
    return false;
  }

  const passwordHash = await argon2.hash(admin.password, {
    type: argon2.argon2id,
  });

  await prisma.user.create({
    data: {
      userId: randomUUID(),
      email: admin.email,
      username: admin.username,
      passwordHash,
      role: 'ADMIN',
      createdAt: now,
    },
  });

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
