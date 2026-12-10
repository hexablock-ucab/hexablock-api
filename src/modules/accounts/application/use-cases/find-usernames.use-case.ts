import { UserId } from '../../../../shared/domain/user-id';
import { UserRepository } from '../ports/user-repository';
import {
  FindUsernamesInput,
  FindUsernamesOutput,
  IFindUsernamesUseCase,
} from '../ports/input/find-usernames.port';

export class FindUsernamesUseCase implements IFindUsernamesUseCase {
  constructor(private readonly users: UserRepository) {}

  public async execute(input: FindUsernamesInput): Promise<FindUsernamesOutput> {
    if (input.userIds.length === 0) {
      return new Map<string, string>();
    }

    const uniqueById = new Map<string, UserId>();
    for (const userId of input.userIds) {
      if (!uniqueById.has(userId.value)) {
        uniqueById.set(userId.value, userId);
      }
    }

    const found = await this.users.findUsernamesByIds(Array.from(uniqueById.values()));
    const result = new Map<string, string>();
    for (const [id, username] of found.entries()) {
      result.set(id, username.value);
    }

    return result;
  }
}
