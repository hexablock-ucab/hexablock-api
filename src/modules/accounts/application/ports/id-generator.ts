import { UserId } from '../../../../shared/domain/user-id';

export interface IdGenerator {
  nextUserId(): UserId;
}
