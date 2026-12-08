import { UserId } from '../../../src/shared/domain';
import { UsernameDirectory } from '../../../src/modules/progress/application';

export class InMemoryUsernameDirectory implements UsernameDirectory {
  private readonly usernames = new Map<string, string>();

  public register(userId: string, username: string): void {
    this.usernames.set(userId, username);
  }

  public findByUserIds(userIds: readonly UserId[]): Promise<ReadonlyMap<string, string>> {
    const resolved = new Map<string, string>();
    for (const userId of userIds) {
      const username = this.usernames.get(userId.value);
      if (username !== undefined) {
        resolved.set(userId.value, username);
      }
    }
    return Promise.resolve(resolved);
  }
}
