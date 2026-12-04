import { IdGenerator } from '../../../src/modules/accounts/application/ports/id-generator';
import { UserId } from '../../../src/shared/domain/user-id';

export class SequenceIdGenerator implements IdGenerator {
  private index = 0;

  constructor(private readonly ids: readonly string[]) {}

  public nextUserId(): UserId {
    const id = this.ids[this.index];
    if (!id) {
      throw new Error('SequenceIdGenerator ran out of configured UUIDs');
    }
    this.index += 1;
    return UserId.create(id);
  }
}
