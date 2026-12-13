import { DomainError, UserId } from '../../../../shared/domain';

/**
 * A ranked player the username directory did not return. The foreign keys
 * make it impossible today, so it is a server fault (500), reported in the
 * stable error format with the user it concerns.
 */
export class MissingUsernameError extends DomainError {
  constructor(userId: UserId) {
    super('INTERNAL_ERROR', `Username not found for user ${userId.value}`, [
      { field: 'userId', issue: `No username for ranked user ${userId.value}` },
    ]);
  }
}

/** The username of one leaderboard row, read from the names the directory returned. */
export function requireUsername(usernames: ReadonlyMap<string, string>, userId: UserId): string {
  const username = usernames.get(userId.value);
  if (username === undefined) {
    throw new MissingUsernameError(userId);
  }
  return username;
}
