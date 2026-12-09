import { UserId } from '../../../../shared/domain';
import { IFindUsernamesUseCase } from '../../../accounts';
import { UsernameDirectory } from '../../application';

export class AccountsUsernameDirectoryAdapter implements UsernameDirectory {
  constructor(private readonly findUsernamesUseCase: IFindUsernamesUseCase) {}

  public async findByUserIds(userIds: readonly UserId[]): Promise<ReadonlyMap<string, string>> {
    if (userIds.length === 0) {
      return new Map();
    }
    return this.findUsernamesUseCase.execute({ userIds });
  }
}
