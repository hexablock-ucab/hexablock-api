import { UserId } from '../../../../shared/domain';

/** The username of one leaderboard row, read from the names the directory returned. */
export function requireUsername(usernames: ReadonlyMap<string, string>, userId: UserId): string {
  const username = usernames.get(userId.value);
  if (username === undefined) {
    throw new Error(`Username not found for user ${userId.value}`);
  }
  return username;
}
