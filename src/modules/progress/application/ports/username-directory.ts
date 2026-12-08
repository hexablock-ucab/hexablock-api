import { UserId } from '../../../../shared/domain';

export interface UsernameDirectory {
  findByUserIds(userIds: readonly UserId[]): Promise<ReadonlyMap<string, string>>;
}
