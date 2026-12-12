import { Clock } from '../../../../shared/application/ports/clock';
import { LevelId, LevelNotFoundError, Timestamp } from '../../../../shared/domain';
import {
  LevelDocument,
  LevelDocumentObject,
  LevelValidationError,
  LevelValidatorRegistry,
} from '../../domain';
import { LevelDocumentChecker } from '../ports/level-document-checker';
import { LevelRepository } from '../ports/level-repository';
import { IUpdateLevelUseCase, UpdateLevelInput } from '../ports/input/update-level.port';

export class UpdateLevelUseCase implements IUpdateLevelUseCase {
  constructor(
    private readonly levelRepository: LevelRepository,
    private readonly validatorRegistry: LevelValidatorRegistry,
    private readonly documentChecker: LevelDocumentChecker,
    private readonly clock: Clock,
  ) {}

  public async execute(input: UpdateLevelInput): Promise<LevelDocumentObject> {
    const targetLevelId = LevelId.create(input.levelId, 'levelId');
    const newDocument = LevelDocument.create(this.documentChecker.check(input.document));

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

    await this.levelRepository.update(revised);
    return revised.document.toPlainObject();
  }
}
