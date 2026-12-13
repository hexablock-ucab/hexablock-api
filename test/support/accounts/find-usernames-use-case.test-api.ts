import {
  FindUsernamesOutput,
  IFindUsernamesUseCase,
} from '../../../src/modules/accounts/application/ports/input/find-usernames.port';
import { FindUsernamesUseCase } from '../../../src/modules/accounts/application/use-cases/find-usernames.use-case';
import { UserId } from '../../../src/shared/domain/user-id';
import { InMemoryUserRepository } from './in-memory-user.repository';
import { AccountOverrides, UserAccountMother } from './user-account.mother';

export class FindUsernamesUseCaseTestApi {
  private readonly repository = new InMemoryUserRepository();
  private result: FindUsernamesOutput | undefined;

  public static create(): FindUsernamesUseCaseTestApi {
    return new FindUsernamesUseCaseTestApi();
  }

  public givenExistingAccount(overrides: AccountOverrides): this {
    void this.repository.save(UserAccountMother.player(overrides));
    return this;
  }

  public async whenFindingUsernamesFor(rawIds: readonly string[]): Promise<void> {
    const useCase: IFindUsernamesUseCase = new FindUsernamesUseCase(this.repository);
    const userIds = rawIds.map((id) => UserId.create(id));
    this.result = await useCase.execute({ userIds });
  }

  public thenResolvedUsernamesMatch(
    expectedEntries: ReadonlyArray<readonly [string, string]>,
  ): void {
    expect(this.result).toBeDefined();
    expect(Array.from(this.result!.entries())).toEqual(expectedEntries);
  }
}
