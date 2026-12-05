import { AuthorizedInput } from '../../../../shared/application/decorators';
import { Clock } from '../../../../shared/application/ports/clock';
import { IUseCase } from '../../../../shared/application/ports/use-case';
import { LevelId, Timestamp } from '../../../../shared/domain';
import {
  LevelDocument,
  LevelDocumentObject,
  LevelNotFoundError,
  LevelValidationError,
  LevelValidatorRegistry,
} from '../../domain';
import { LevelRepository } from '../ports/level-repository';

export interface UpdateLevelInput extends AuthorizedInput {
  readonly levelId: string;
  readonly document: unknown;
}

export class UpdateLevelUseCase implements IUseCase<UpdateLevelInput, LevelDocumentObject> {
  constructor(
    private readonly levelRepository: LevelRepository,
    private readonly validatorRegistry: LevelValidatorRegistry,
    private readonly clock: Clock,
  ) {}

  public async execute(input: UpdateLevelInput): Promise<LevelDocumentObject> {
    const targetLevelId = LevelId.create(input.levelId, 'levelId');
    const newDocument = LevelDocument.create(input.document);

    if (!newDocument.levelId.equals(targetLevelId)) {
      throw new LevelValidationError('Invalid level update request', [
        { field: 'levelId', issue: 'Body levelId must match path parameter levelId' },
      ]);
    }

    const existing = await this.levelRepository.findById(targetLevelId);
    if (!existing) {
      throw new LevelNotFoundError(targetLevelId.value);
    }

    const validator = this.validatorRegistry.validatorFor(existing.gameId);
    const now = Timestamp.fromDate(this.clock.now());
    const revised = existing.revise(newDocument, validator, now);

    const uniqueKey = validator.uniquePayloadKey(newDocument);
    if (uniqueKey !== null) {
      const existingLevels = await this.levelRepository.findByGameId(existing.gameId);
      const duplicate = existingLevels.find(
        (stored) =>
          !stored.levelId.equals(targetLevelId) &&
          validator.uniquePayloadKey(stored.document) === uniqueKey,
      );
      if (duplicate) {
        throw new LevelValidationError('Invalid level definition', [
          {
            field: 'payload',
            issue: `Duplicate unique payload key (${uniqueKey}) already used by level ${duplicate.levelId.value}`,
          },
        ]);
      }
    }

    await this.levelRepository.update(revised);
    return revised.document.toPlainObject();
  }
}
