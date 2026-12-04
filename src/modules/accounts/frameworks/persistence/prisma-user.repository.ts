import { Prisma, User as PrismaUser } from '@prisma/client';
import { UserId } from '../../../../shared/domain/user-id';
import { PrismaService } from '../../../../shared/frameworks/database/prisma.service';
import { UserRepository } from '../../application/ports/user-repository';
import { EmailTakenError, UsernameTakenError } from '../../domain/account-errors';
import { Email } from '../../domain/email';
import { PasswordHash } from '../../domain/password-hash';
import { Role } from '../../domain/role';
import { UserAccount } from '../../domain/user-account';
import { Username } from '../../domain/username';

function toDomainUserAccount(row: PrismaUser): UserAccount {
  return UserAccount.restore({
    userId: UserId.create(row.userId),
    email: Email.create(row.email),
    username: Username.create(row.username),
    passwordHash: PasswordHash.create(row.passwordHash),
    role: Role.create(row.role),
    createdAt: row.createdAt,
  });
}

function collectConstraintSignals(error: Prisma.PrismaClientKnownRequestError): string {
  const parts: string[] = [error.message];
  const meta = error.meta;
  if (meta && typeof meta === 'object') {
    const target = meta.target;
    if (Array.isArray(target)) {
      parts.push(target.map(String).join(','));
    } else if (typeof target === 'string') {
      parts.push(target);
    }

    const constraint = meta.constraint;
    if (typeof constraint === 'string') {
      parts.push(constraint);
    }
  }
  return parts.join(' ').toLowerCase();
}

export class PrismaUserRepository implements UserRepository {
  constructor(private readonly prisma: PrismaService) {}

  public async save(account: UserAccount): Promise<void> {
    try {
      await this.prisma.user.create({
        data: {
          userId: account.userId.value,
          email: account.email.value,
          username: account.username.value,
          passwordHash: account.passwordHash.value,
          role: account.role.value,
          createdAt: account.createdAt,
        },
      });
    } catch (error: unknown) {
      this.rethrowUniqueViolation(error);
      throw error;
    }
  }

  public async findByEmail(email: Email): Promise<UserAccount | null> {
    const row = await this.prisma.user.findUnique({
      where: { email: email.value },
    });

    return row ? toDomainUserAccount(row) : null;
  }

  public async existsByEmail(email: Email): Promise<boolean> {
    const row = await this.prisma.user.findUnique({
      where: { email: email.value },
      select: { userId: true },
    });

    return row !== null;
  }

  public async existsByUsername(username: Username): Promise<boolean> {
    const rows = await this.prisma.$queryRaw<Array<{ user_id: string }>>`
      SELECT "user_id"
      FROM "users"
      WHERE lower("username") = ${username.normalized()}
      LIMIT 1
    `;

    return rows.length > 0;
  }

  public async findUsernamesByIds(
    userIds: readonly UserId[],
  ): Promise<ReadonlyMap<string, Username>> {
    if (userIds.length === 0) {
      return new Map<string, Username>();
    }

    const rows = await this.prisma.user.findMany({
      where: {
        userId: {
          in: userIds.map((id) => id.value),
        },
      },
      select: {
        userId: true,
        username: true,
      },
    });

    const result = new Map<string, Username>();
    for (const row of rows) {
      result.set(row.userId.toLowerCase(), Username.create(row.username));
    }
    return result;
  }

  private rethrowUniqueViolation(error: unknown): void {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') {
      return;
    }

    const signals = collectConstraintSignals(error);
    if (signals.includes('users_email_key') || signals.includes('email')) {
      throw new EmailTakenError();
    }
    if (signals.includes('users_username_lower_key') || signals.includes('username')) {
      throw new UsernameTakenError();
    }
  }
}
