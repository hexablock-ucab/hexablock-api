import { HexaFitLevelValidator, HexaSortLevelValidator } from '../../../src/modules/levels/domain';
import { LevelDomainTestApi } from '../../support/levels/level-domain.test-api';
import { LevelMother } from '../../support/levels/level.mother';

describe('Level schema validators and registry (Strategy)', () => {
  describe('LevelValidatorRegistry', () => {
    it('should_return_registered_validator_when_game_id_is_registered', () => {
      const api = LevelDomainTestApi.create();

      api.whenLookingUpValidator('hexa-fit');

      api.thenValidatorRegisteredFor('hexa-fit');
    });

    it('should_throw_game_not_found_when_no_validator_is_registered_for_game_id', () => {
      const api = LevelDomainTestApi.create();

      api.whenLookingUpValidator('hexa-unknown');

      api.thenFailedWithCode('GAME_NOT_FOUND', 'gameId');
    });

    it('should_throw_error_when_duplicate_validators_are_registered_for_same_game_id', () => {
      const api = LevelDomainTestApi.create();

      api.whenRegisteringDuplicateValidators();

      api.thenFailedWithErrorMessage('Duplicate level schema validator');
    });
  });

  describe('HexaFitLevelValidator', () => {
    const validator = new HexaFitLevelValidator();

    it('should_validate_hexa_fit_level_and_return_null_unique_key_when_rules_hold', () => {
      const api = LevelDomainTestApi.create();

      api.whenValidatingWith(validator, LevelMother.validHexaFitRaw());

      api.thenUniquePayloadKeyIs(null);
    });

    it('should_reject_mismatched_level_id_number_when_rule_l1_is_violated', () => {
      const api = LevelDomainTestApi.create();

      api.whenValidatingWith(validator, {
        ...LevelMother.validHexaFitRaw(),
        levelId: 'hexa-fit-099',
      });

      api.thenFailedWithCode('VALIDATION_ERROR', 'levelId');
    });

    it('should_reject_unsupported_topology_when_board_topology_is_unknown', () => {
      const raw = LevelMother.validHexaFitRaw();
      const api = LevelDomainTestApi.create();

      api.whenValidatingWith(validator, {
        ...raw,
        board: { ...raw.board, topology: 'square' },
      });

      api.thenFailedWithCode('VALIDATION_ERROR', 'board.topology');
    });

    it('should_reject_regular_board_shape_when_validating_hexa_fit_level', () => {
      const raw = LevelMother.validHexaFitRaw();
      const api = LevelDomainTestApi.create();

      api.whenValidatingWith(validator, {
        ...raw,
        board: { topology: 'hex', shape: { kind: 'regular', radius: 2 } },
      });

      api.thenFailedWithCode('VALIDATION_ERROR', 'board.shape.kind');
    });

    it('should_reject_invalid_coordinate_dimension_when_rule_l2_is_violated', () => {
      const raw = LevelMother.validHexaFitRaw();
      const api = LevelDomainTestApi.create();

      api.whenValidatingWith(validator, {
        ...raw,
        board: {
          topology: 'hex',
          shape: { kind: 'cells', cells: [[0, 0, 0]] },
        },
      });

      api.thenFailedWithCode('VALIDATION_ERROR', 'board.shape.cells[0]');
    });

    it('should_reject_disconnected_figure_when_rule_f1_is_violated', () => {
      const raw = LevelMother.validHexaFitRaw();
      const api = LevelDomainTestApi.create();

      api.whenValidatingWith(validator, {
        ...raw,
        board: {
          topology: 'hex',
          shape: {
            kind: 'cells',
            cells: [
              [0, 0],
              [5, 5],
            ],
          },
        },
        payload: {
          pieces: [{ cells: [[0, 0]] }, { cells: [[0, 0]] }],
          par: { moves: 2, seconds: 10 },
        },
      });

      api.thenFailedWithCode('VALIDATION_ERROR', 'board.shape.cells');
    });

    it('should_reject_figure_with_hole_when_rule_f1_is_violated', () => {
      const raw = LevelMother.validHexaFitRaw();
      const api = LevelDomainTestApi.create();

      api.whenValidatingWith(validator, {
        ...raw,
        board: {
          topology: 'hex',
          shape: {
            kind: 'cells',
            cells: [
              [1, 0],
              [1, -1],
              [0, -1],
              [-1, 0],
              [-1, 1],
              [0, 1],
            ],
          },
        },
        payload: {
          pieces: [
            {
              cells: [
                [0, 0],
                [1, 0],
                [1, -1],
                [0, -1],
                [-1, 0],
                [-1, 1],
              ],
            },
          ],
          par: { moves: 2, seconds: 10 },
        },
      });

      api.thenFailedWithCode('VALIDATION_ERROR', 'board.shape.cells');
    });

    it('should_reject_disconnected_piece_when_rule_f2_is_violated', () => {
      const raw = LevelMother.validHexaFitRaw();
      const api = LevelDomainTestApi.create();

      api.whenValidatingWith(validator, {
        ...raw,
        board: {
          topology: 'hex',
          shape: {
            kind: 'cells',
            cells: [
              [0, 0],
              [1, 0],
            ],
          },
        },
        payload: {
          pieces: [
            {
              cells: [
                [0, 0],
                [3, 0],
              ],
            },
          ],
          par: { moves: 2, seconds: 10 },
        },
      });

      api.thenFailedWithCode('VALIDATION_ERROR', 'payload.pieces[0].cells');
    });

    it('should_reject_area_mismatch_when_rule_f3_is_violated', () => {
      const raw = LevelMother.validHexaFitRaw();
      const api = LevelDomainTestApi.create();

      api.whenValidatingWith(validator, {
        ...raw,
        payload: {
          pieces: [{ cells: [[0, 0]] }],
          par: { moves: 2, seconds: 10 },
        },
      });

      api.thenFailedWithCode('VALIDATION_ERROR', 'payload.pieces');
    });

    it('should_reject_par_moves_lower_than_piece_count_when_rule_f4_is_violated', () => {
      const raw = LevelMother.validHexaFitRaw();
      const api = LevelDomainTestApi.create();

      api.whenValidatingWith(validator, {
        ...raw,
        payload: {
          ...raw.payload,
          par: { moves: 1, seconds: 30 },
        },
      });

      api.thenFailedWithCode('VALIDATION_ERROR', 'payload.par.moves');
    });

    it('should_reject_overlapping_solution_when_rule_f5_is_violated', () => {
      const raw = LevelMother.validHexaFitRaw();
      const api = LevelDomainTestApi.create();

      api.whenValidatingWith(validator, {
        ...raw,
        payload: {
          ...raw.payload,
          solution: [
            { at: [0, 0], rotation: 1 },
            { at: [0, 0], rotation: 1 },
          ],
        },
      });

      api.thenFailedWithCode('VALIDATION_ERROR', 'payload.solution');
    });

    it('should_reject_solution_leaving_figure_when_rule_f5_is_violated', () => {
      const raw = LevelMother.validHexaFitRaw();
      const api = LevelDomainTestApi.create();

      api.whenValidatingWith(validator, {
        ...raw,
        payload: {
          ...raw.payload,
          solution: [
            { at: [5, 5], rotation: 1 },
            { at: [0, -1], rotation: 1 },
          ],
        },
      });

      api.thenFailedWithCode('VALIDATION_ERROR', 'payload.solution');
    });

    it('should_reject_solution_with_wrong_placement_count_when_rule_f5_is_violated', () => {
      const raw = LevelMother.validHexaFitRaw();
      const api = LevelDomainTestApi.create();

      api.whenValidatingWith(validator, {
        ...raw,
        payload: {
          ...raw.payload,
          solution: [{ at: [0, 0], rotation: 1 }],
        },
      });

      api.thenFailedWithCode('VALIDATION_ERROR', 'payload.solution');
    });

    it('should_reject_non_symmetric_piece_already_in_solved_orientation_when_solution_is_present', () => {
      const raw = LevelMother.validHexaFitRaw();
      const api = LevelDomainTestApi.create();

      api.whenValidatingWith(validator, {
        ...raw,
        board: {
          topology: 'hex',
          shape: {
            kind: 'cells',
            cells: [
              [0, 0],
              [1, 0],
              [0, 1],
            ],
          },
        },
        payload: {
          pieces: [
            {
              cells: [
                [0, 0],
                [1, 0],
              ],
            },
            {
              cells: [[0, 0]],
            },
          ],
          par: { moves: 2, seconds: 10 },
          solution: [
            { at: [0, 0], rotation: 0 },
            { at: [0, 1], rotation: 0 },
          ],
        },
      });

      api.thenFailedWithCode('VALIDATION_ERROR', 'payload.pieces[0]');
    });

    it('should_accept_symmetric_single_cell_piece_with_zero_rotation_when_solution_covers_figure', () => {
      const raw = LevelMother.validHexaFitRaw();
      const api = LevelDomainTestApi.create();

      api.whenValidatingWith(validator, {
        ...raw,
        board: {
          topology: 'hex',
          shape: {
            kind: 'cells',
            cells: [[0, 0]],
          },
        },
        payload: {
          pieces: [{ cells: [[0, 0]] }],
          par: { moves: 1, seconds: 10 },
          solution: [{ at: [0, 0], rotation: 0 }],
        },
      });

      api.thenSucceeded();
    });
  });

  describe('HexaSortLevelValidator', () => {
    const validator = new HexaSortLevelValidator();

    it('should_validate_hexa_sort_level_and_return_seed_unique_key_when_rules_hold', () => {
      const api = LevelDomainTestApi.create();

      api.whenValidatingWith(validator, LevelMother.validHexaSortRaw({ seed: 2042 }));

      api.thenUniquePayloadKeyIs('seed:2042');
    });

    it('should_reject_min_greater_than_max_stack_size_when_rule_s1_is_violated', () => {
      const raw = LevelMother.validHexaSortRaw();
      const api = LevelDomainTestApi.create();

      api.whenValidatingWith(validator, {
        ...raw,
        payload: {
          ...raw.payload,
          tray: {
            seed: 1001,
            colors: ['red', 'cyan'],
            stackSize: { min: 5, max: 3 },
          },
        },
      });

      api.thenFailedWithCode('VALIDATION_ERROR', 'payload.tray.stackSize');
    });

    it('should_reject_non_descending_move_thresholds_when_rule_s2_is_violated', () => {
      const raw = LevelMother.validHexaSortRaw();
      const api = LevelDomainTestApi.create();

      api.whenValidatingWith(validator, {
        ...raw,
        payload: {
          ...raw.payload,
          moveThresholds: [10, 12],
        },
      });

      api.thenFailedWithCode('VALIDATION_ERROR', 'payload.moveThresholds');
    });

    it('should_reject_unknown_color_when_validating_hexa_sort_tray', () => {
      const raw = LevelMother.validHexaSortRaw();
      const api = LevelDomainTestApi.create();

      api.whenValidatingWith(validator, {
        ...raw,
        payload: {
          ...raw.payload,
          tray: {
            seed: 1001,
            colors: ['red', 'magenta'],
            stackSize: { min: 1, max: 4 },
          },
        },
      });

      api.thenFailedWithCode('VALIDATION_ERROR', 'payload.tray.colors[1]');
    });

    it('should_reject_duplicate_colors_when_validating_hexa_sort_tray', () => {
      const raw = LevelMother.validHexaSortRaw();
      const api = LevelDomainTestApi.create();

      api.whenValidatingWith(validator, {
        ...raw,
        payload: {
          ...raw.payload,
          tray: {
            seed: 1001,
            colors: ['red', 'red'],
            stackSize: { min: 1, max: 4 },
          },
        },
      });

      api.thenFailedWithCode('VALIDATION_ERROR', 'payload.tray.colors[1]');
    });

    it('should_reject_out_of_range_seed_when_validating_hexa_sort_tray', () => {
      const raw = LevelMother.validHexaSortRaw();
      const api = LevelDomainTestApi.create();

      api.whenValidatingWith(validator, {
        ...raw,
        payload: {
          ...raw.payload,
          tray: {
            seed: -5,
            colors: ['red', 'cyan'],
            stackSize: { min: 1, max: 4 },
          },
        },
      });

      api.thenFailedWithCode('VALIDATION_ERROR', 'payload.tray.seed');
    });

    it('should_reject_unknown_payload_property_when_validating_hexa_sort_level', () => {
      const raw = LevelMother.validHexaSortRaw();
      const api = LevelDomainTestApi.create();

      api.whenValidatingWith(validator, {
        ...raw,
        payload: {
          ...raw.payload,
          extraField: true,
        },
      });

      api.thenFailedWithCode('VALIDATION_ERROR', 'payload.extraField');
    });
  });

  describe('Repository level files and invalid fixtures parity', () => {
    it('should_accept_every_bundled_level_and_schema_example_when_validated_by_domain', () => {
      const api = LevelDomainTestApi.create();

      api.whenValidatingAllBundledLevelsAndExamples();

      api.thenAllBundledFilesPassed(27);
    });

    it('should_reject_every_invalid_json_fixture_when_validated_by_domain', () => {
      const api = LevelDomainTestApi.create();

      api.whenValidatingAllInvalidLevelFixtures();

      api.thenAllInvalidFixturesWereRejected(9);
    });
  });
});
