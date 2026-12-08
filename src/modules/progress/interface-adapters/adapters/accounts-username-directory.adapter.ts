import { IUseCase } from '../../../../shared/application/ports/use-case';
import { UserId } from '../../../../shared/domain';
import { FindUsernamesInput, FindUsernamesOutput } from '../../../accounts';
import { UsernameDirectory } from '../../application';

export class AccountsUsernameDirectoryAdapter implements UsernameDirectory {
  constructor(
    private readonly findUsernamesUseCase: IUseCase<FindUsernamesInput, FindUsernamesOutput>,
  ) {}

  public async findByUserIds(userIds: readonly UserId[]): Promise<ReadonlyMap<string, string>> {
    if (userIds.length === 0) {
      return new Map();
    }
    return this.findUsernamesUseCase.execute({ userIds });
  }
}
