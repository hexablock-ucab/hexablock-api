import { IUseCase } from '../../../../../shared/application/ports/use-case';
import { UserId } from '../../../../../shared/domain/user-id';

export interface FindUsernamesInput {
  readonly userIds: readonly UserId[];
}

export type FindUsernamesOutput = ReadonlyMap<string, string>;

/** Input port of the FindUsernames use case: what controllers and other modules depend on. */
export interface IFindUsernamesUseCase extends IUseCase<FindUsernamesInput, FindUsernamesOutput> {
  execute(input: FindUsernamesInput): Promise<FindUsernamesOutput>;
}
