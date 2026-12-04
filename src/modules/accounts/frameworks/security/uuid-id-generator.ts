import { randomUUID } from 'node:crypto';
import { UserId } from '../../../../shared/domain/user-id';
import { IdGenerator } from '../../application/ports/id-generator';

export class UuidIdGenerator implements IdGenerator {
  public nextUserId(): UserId {
    return UserId.create(randomUUID());
  }
}
