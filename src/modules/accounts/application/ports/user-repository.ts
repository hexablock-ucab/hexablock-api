import { UserId } from '../../../../shared/domain/user-id';
import { Email } from '../../domain/email';
import { UserAccount } from '../../domain/user-account';
import { Username } from '../../domain/username';

export interface UserRepository {
  save(account: UserAccount): Promise<void>;
  findByEmail(email: Email): Promise<UserAccount | null>;
  existsByEmail(email: Email): Promise<boolean>;
  existsByUsername(username: Username): Promise<boolean>;
  findUsernamesByIds(userIds: readonly UserId[]): Promise<ReadonlyMap<string, Username>>;
}
