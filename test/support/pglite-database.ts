import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import { execFile } from 'node:child_process';
import path from 'node:path';
import { promisify } from 'node:util';
import { PrismaService } from '../../src/shared/frameworks/database/prisma.service';

const execFileAsync = promisify(execFile);
const REPO_ROOT = path.resolve(__dirname, '..', '..');

export class PGliteTestDatabase {
  public readonly pglite: PGlite;
  public readonly server: PGLiteSocketServer;
  public readonly url: string;
  public readonly prisma: PrismaService;

  private constructor(
    pglite: PGlite,
    server: PGLiteSocketServer,
    url: string,
    prisma: PrismaService,
  ) {
    this.pglite = pglite;
    this.server = server;
    this.url = url;
    this.prisma = prisma;
  }

  public static async start(): Promise<PGliteTestDatabase> {
    const pglite = new PGlite();
    const server = new PGLiteSocketServer({
      db: pglite,
      host: '127.0.0.1',
      port: 0,
      maxConnections: 1,
    });

    await server.start();

    const serverConn = server.getServerConn();
    const url = `postgresql://postgres:postgres@${serverConn}/postgres?sslmode=disable&connection_limit=1`;

    try {
      await PGliteTestDatabase.applyMigrations(url);
      const prisma = new PrismaService(url);
      await prisma.$connect();
      return new PGliteTestDatabase(pglite, server, url, prisma);
    } catch (error) {
      await server.stop();
      await pglite.close();
      throw error;
    }
  }

  private static async applyMigrations(url: string): Promise<void> {
    const prismaBinary = path.join(
      REPO_ROOT,
      'node_modules',
      '.bin',
      process.platform === 'win32' ? 'prisma.cmd' : 'prisma',
    );

    await execFileAsync(prismaBinary, ['migrate', 'deploy'], {
      cwd: REPO_ROOT,
      // Node 24 refuses to spawn a .cmd file on Windows unless it runs through a shell.
      shell: process.platform === 'win32',
      env: {
        ...process.env,
        DATABASE_URL: url,
        DIRECT_URL: url,
      },
    });
  }

  public async resetTables(): Promise<void> {
    await this.prisma.$executeRawUnsafe(
      'TRUNCATE TABLE "level_progress", "game_progress", "levels", "users", "games" CASCADE',
    );
  }

  public async stop(): Promise<void> {
    await this.prisma.$disconnect();
    await this.server.stop();
    await this.pglite.close();
  }
}
