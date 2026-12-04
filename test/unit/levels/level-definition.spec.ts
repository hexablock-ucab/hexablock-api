import { LevelDomainTestApi } from '../../support/levels/level-domain.test-api';
import { LevelMother } from '../../support/levels/level.mother';

describe('Levels domain entities and value objects', () => {
  describe('GameName, LevelNumber, LevelVersion, and Game', () => {
    it('should_trim_and_store_name_when_creating_valid_game_name', () => {
      const api = LevelDomainTestApi.create();

      api.whenCreatingGameName('  Hexa Fit  ');

      api.thenGameNameIs('Hexa Fit');
    });

    it('should_reject_blank_or_overlong_name_when_creating_game_name', () => {
      const api = LevelDomainTestApi.create();

      api.whenCreatingGameName('   ');

      api.thenFailedWithCode('VALIDATION_ERROR', 'name');
    });

    it('should_pad_number_to_three_digits_when_creating_level_number', () => {
      const api = LevelDomainTestApi.create();

      api.whenCreatingLevelNumber(7);

      api.thenLevelNumberIs(7, '007');
    });

    it('should_reject_zero_or_non_integer_when_creating_level_number', () => {
      const api = LevelDomainTestApi.create();

      api.whenCreatingLevelNumber(0);

      api.thenFailedWithCode('VALIDATION_ERROR', 'number');
    });

    it('should_compare_versions_strictly_when_creating_level_version', () => {
      const api = LevelDomainTestApi.create();

      api.whenCreatingLevelVersion(2);

      api.thenLevelVersionIs(2);
    });

    it('should_reject_zero_or_negative_when_creating_level_version', () => {
      const api = LevelDomainTestApi.create();

      api.whenCreatingLevelVersion(-1);

      api.thenFailedWithCode('VALIDATION_ERROR', 'version');
    });

    it('should_report_whether_variant_has_levels_when_querying_catalog_game', () => {
      const api = LevelDomainTestApi.create();
      const endless = LevelMother.hexaLinesGame();
      const levelBased = LevelMother.hexaFitGame();

      api.thenGamePropertiesHold(endless, false);
      api.thenGamePropertiesHold(levelBased, true);
    });
  });

  describe('LevelDocument', () => {
    it('should_create_immutable_document_when_valid_common_fields_are_provided', () => {
      const api = LevelDomainTestApi.create();

      api.whenCreatingDocument(LevelMother.validHexaFitRaw());

      api.thenDocumentMatches('hexa-fit-001', 1);
    });

    it('should_reject_unknown_top_level_field_when_creating_level_document', () => {
      const api = LevelDomainTestApi.create();

      api.whenCreatingDocument({ ...LevelMother.validHexaFitRaw(), author: 'unknown' });

      api.thenFailedWithCode('VALIDATION_ERROR', 'author');
    });

    it('should_reject_unsupported_format_version_when_creating_level_document', () => {
      const api = LevelDomainTestApi.create();

      api.whenCreatingDocument({ ...LevelMother.validHexaFitRaw(), formatVersion: 2 });

      api.thenFailedWithCode('VALIDATION_ERROR', 'formatVersion');
    });

    it('should_reject_out_of_range_difficulty_when_creating_level_document', () => {
      const api = LevelDomainTestApi.create();

      api.whenCreatingDocument({ ...LevelMother.validHexaFitRaw(), difficulty: 6 });

      api.thenFailedWithCode('VALIDATION_ERROR', 'difficulty');
    });

    it('should_reject_duplicate_board_cells_when_creating_level_document', () => {
      const raw = LevelMother.validHexaFitRaw();
      const api = LevelDomainTestApi.create();

      api.whenCreatingDocument({
        ...raw,
        board: {
          topology: 'hex',
          shape: {
            kind: 'cells',
            cells: [
              [0, 0],
              [0, 0],
            ],
          },
        },
      });

      api.thenFailedWithCode('VALIDATION_ERROR', 'board.shape.cells[1]');
    });

    it('should_reject_invalid_board_shape_kind_when_creating_level_document', () => {
      const raw = LevelMother.validHexaFitRaw();
      const api = LevelDomainTestApi.create();

      api.whenCreatingDocument({
        ...raw,
        board: {
          topology: 'hex',
          shape: { kind: 'polygon', sides: 6 },
        },
      });

      api.thenFailedWithCode('VALIDATION_ERROR', 'board.shape.kind');
    });
  });

  describe('LevelDefinition aggregate', () => {
    it('should_create_level_definition_when_document_passes_variant_validator', () => {
      const api = LevelDomainTestApi.create();

      api.whenCreatingDefinition(LevelMother.validHexaFitRaw(), '2026-12-03T12:00:00.000Z');

      api.thenDefinitionHasIdentityAndVersion('hexa-fit-001', 1, '2026-12-03T12:00:00.000Z');
    });

    it('should_revise_level_definition_when_version_is_strictly_greater_and_identity_matches', () => {
      const existing = LevelMother.hexaFitDefinition({ version: 1 });
      const api = LevelDomainTestApi.create().givenExistingDefinition(existing);

      api.whenRevisingDefinition(
        LevelMother.validHexaFitRaw({ version: 2, difficulty: 2 }),
        '2026-12-03T14:00:00.000Z',
      );

      api.thenDefinitionHasIdentityAndVersion('hexa-fit-001', 2, '2026-12-03T14:00:00.000Z');
    });

    it('should_reject_revision_with_version_not_greater_when_version_equals_current', () => {
      const existing = LevelMother.hexaFitDefinition({ version: 2 });
      const api = LevelDomainTestApi.create().givenExistingDefinition(existing);

      api.whenRevisingDefinition(LevelMother.validHexaFitRaw({ version: 2 }));

      api.thenFailedWithCode('LEVEL_VERSION_NOT_GREATER', 'version');
    });

    it('should_reject_revision_when_level_id_differs_from_existing_level', () => {
      const existing = LevelMother.hexaFitDefinition({ number: 1, version: 1 });
      const api = LevelDomainTestApi.create().givenExistingDefinition(existing);

      api.whenRevisingDefinition(LevelMother.validHexaFitRaw({ number: 2, version: 2 }));

      api.thenFailedWithCode('VALIDATION_ERROR', 'levelId');
    });

    it('should_reject_revision_when_game_id_differs_from_existing_level', () => {
      const existing = LevelMother.hexaFitDefinition({ number: 1, version: 1 });
      const api = LevelDomainTestApi.create().givenExistingDefinition(existing);

      api.whenRevisingDefinition({
        ...LevelMother.validHexaSortRaw({ number: 1, version: 2 }),
        levelId: 'hexa-fit-001',
      });

      api.thenFailedWithCode('VALIDATION_ERROR', 'gameId');
    });

    it('should_reject_revision_when_number_differs_from_existing_level', () => {
      const existing = LevelMother.hexaFitDefinition({ number: 1, version: 1 });
      const api = LevelDomainTestApi.create().givenExistingDefinition(existing);

      api.whenRevisingDefinition({
        ...LevelMother.validHexaFitRaw({ number: 1, version: 2 }),
        number: 2,
      });

      api.thenFailedWithCode('VALIDATION_ERROR', 'number');
    });
  });
});
