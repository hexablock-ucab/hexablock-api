import { IUseCase } from '../../../../../shared/application/ports/use-case';
import { LevelDocumentObject } from '../../../domain';

export interface ListLevelsInput {
  readonly gameId?: string;
  readonly updatedAfter?: string;
}

export interface ListLevelsOutput {
  readonly syncedAt: string;
  readonly levels: readonly LevelDocumentObject[];
}

/** Input port of the ListLevels use case: what controllers and other modules depend on. */
export interface IListLevelsUseCase extends IUseCase<ListLevelsInput, ListLevelsOutput> {
  execute(input: ListLevelsInput): Promise<ListLevelsOutput>;
}
