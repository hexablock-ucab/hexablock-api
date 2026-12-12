import { LevelDocumentObject } from '../../../src/modules/levels/domain';
import { LevelDocumentSchemaTestApi } from '../../support/levels/level-document-schema.test-api';
import { LevelMother } from '../../support/levels/level.mother';

function sortWithTray(tray: Record<string, unknown>): LevelDocumentObject {
  const raw = LevelMother.validHexaSortRaw();
  return {
    ...raw,
    payload: { ...raw.payload, tray: { ...(raw.payload.tray as object), ...tray } },
  };
}

function sortWithPayload(changes: Record<string, unknown>): LevelDocumentObject {
  const raw = LevelMother.validHexaSortRaw();
  return { ...raw, payload: { ...raw.payload, ...changes } };
}

function fitWithPayload(changes: Record<string, unknown>): LevelDocumentObject {
  const raw = LevelMother.validHexaFitRaw();
  return { ...raw, payload: { ...raw.payload, ...changes } };
}

describe('Level document schema (the body of POST and PUT /levels)', () => {
  it('should_accept_a_valid_hexa_fit_level_when_it_follows_the_schema', () => {
    const api = LevelDocumentSchemaTestApi.create().givenBody(LevelMother.validHexaFitRaw());

    api.whenValidating();

    api.thenAccepted();
  });

  it('should_accept_a_valid_hexa_sort_level_when_it_follows_the_schema', () => {
    const api = LevelDocumentSchemaTestApi.create().givenBody(LevelMother.validHexaSortRaw());

    api.whenValidating();

    api.thenAccepted();
  });

  it('should_accept_every_bundled_level_and_example_when_validated_by_the_schema', () => {
    const api = LevelDocumentSchemaTestApi.create();

    api.whenValidatingEveryBundledLevelAndExample();

    api.thenEveryFileWasAccepted(27);
  });

  it('should_reject_a_body_that_is_not_an_object_when_it_is_a_list', () => {
    const api = LevelDocumentSchemaTestApi.create().givenBody([]);

    api.whenValidating();

    api.thenRejectedAt('body');
  });

  it('should_reject_an_unknown_top_level_property_when_the_document_carries_one', () => {
    const api = LevelDocumentSchemaTestApi.create().givenBody({
      ...LevelMother.validHexaSortRaw(),
      extra: true,
    });

    api.whenValidating();

    api.thenRejectedAt('extra');
  });

  it('should_reject_a_missing_property_when_the_payload_is_absent', () => {
    const withoutPayload: Record<string, unknown> = { ...LevelMother.validHexaSortRaw() };
    delete withoutPayload.payload;
    const api = LevelDocumentSchemaTestApi.create().givenBody(withoutPayload);

    api.whenValidating();

    api.thenRejectedAt('payload');
  });

  it('should_reject_an_unsupported_format_version_when_it_is_not_one', () => {
    const api = LevelDocumentSchemaTestApi.create().givenBody({
      ...LevelMother.validHexaSortRaw(),
      formatVersion: 2,
    });

    api.whenValidating();

    api.thenRejectedAt('formatVersion');
  });

  it('should_reject_an_out_of_range_difficulty_when_it_is_above_five', () => {
    const api = LevelDocumentSchemaTestApi.create().givenBody({
      ...LevelMother.validHexaSortRaw(),
      difficulty: 6,
    });

    api.whenValidating();

    api.thenRejectedAt('difficulty');
  });

  it('should_reject_a_level_id_of_another_variant_when_it_does_not_start_with_the_game_id', () => {
    const api = LevelDocumentSchemaTestApi.create().givenBody({
      ...LevelMother.validHexaSortRaw(),
      levelId: 'hexa-fit-001',
    });

    api.whenValidating();

    api.thenRejectedAt('levelId');
  });

  it('should_reject_an_unknown_board_shape_kind_when_it_is_neither_regular_nor_cells', () => {
    const raw = LevelMother.validHexaSortRaw();
    const api = LevelDocumentSchemaTestApi.create().givenBody({
      ...raw,
      board: { ...raw.board, shape: { kind: 'blob', radius: 2 } },
    });

    api.whenValidating();

    api.thenRejectedAt('board.shape.kind');
  });

  it('should_reject_a_regular_shape_with_no_radius_when_the_radius_is_missing', () => {
    const raw = LevelMother.validHexaSortRaw();
    const api = LevelDocumentSchemaTestApi.create().givenBody({
      ...raw,
      board: { ...raw.board, shape: { kind: 'regular' } },
    });

    api.whenValidating();

    api.thenRejectedAt('board.shape.radius');
  });

  it('should_reject_a_duplicate_board_cell_when_the_list_repeats_a_coordinate', () => {
    const raw = LevelMother.validHexaFitRaw();
    const api = LevelDocumentSchemaTestApi.create().givenBody({
      ...raw,
      board: {
        ...raw.board,
        shape: {
          kind: 'cells',
          cells: [
            [0, 0],
            [1, 0],
            [0, 0],
          ],
        },
      },
    });

    api.whenValidating();

    api.thenRejectedAt('board.shape.cells[2]');
  });

  it('should_reject_a_fractional_coordinate_when_a_cell_holds_a_non_integer', () => {
    const raw = LevelMother.validHexaFitRaw();
    const api = LevelDocumentSchemaTestApi.create().givenBody({
      ...raw,
      board: {
        ...raw.board,
        shape: {
          kind: 'cells',
          cells: [
            [0, 0],
            [1.5, 0],
          ],
        },
      },
    });

    api.whenValidating();

    api.thenRejectedAt('board.shape.cells[1][0]');
  });

  it('should_reject_a_regular_shape_when_the_level_is_hexa_fit', () => {
    const raw = LevelMother.validHexaFitRaw();
    const api = LevelDocumentSchemaTestApi.create().givenBody({
      ...raw,
      board: { ...raw.board, shape: { kind: 'regular', radius: 2 } },
    });

    api.whenValidating();

    api.thenRejectedAt('board.shape.kind');
  });

  it('should_reject_an_unknown_payload_property_when_the_level_is_hexa_fit', () => {
    const api = LevelDocumentSchemaTestApi.create().givenBody(fitWithPayload({ extra: 1 }));

    api.whenValidating();

    api.thenRejectedAt('payload.extra');
  });

  it('should_reject_a_missing_par_when_the_level_is_hexa_fit', () => {
    const withoutPar: Record<string, unknown> = { ...LevelMother.validHexaFitRaw().payload };
    delete withoutPar.par;
    const api = LevelDocumentSchemaTestApi.create().givenBody({
      ...LevelMother.validHexaFitRaw(),
      payload: withoutPar,
    });

    api.whenValidating();

    api.thenRejectedAt('payload.par');
  });

  it('should_reject_a_par_without_moves_when_it_is_zero', () => {
    const api = LevelDocumentSchemaTestApi.create().givenBody(
      fitWithPayload({ par: { moves: 0, seconds: 30 } }),
    );

    api.whenValidating();

    api.thenRejectedAt('payload.par.moves');
  });

  it('should_reject_an_empty_piece_list_when_the_level_is_hexa_fit', () => {
    const api = LevelDocumentSchemaTestApi.create().givenBody(fitWithPayload({ pieces: [] }));

    api.whenValidating();

    api.thenRejectedAt('payload.pieces');
  });

  it('should_reject_a_negative_rotation_when_a_solution_placement_has_one', () => {
    const api = LevelDocumentSchemaTestApi.create().givenBody(
      fitWithPayload({
        solution: [
          { at: [0, 0], rotation: -1 },
          { at: [0, -1], rotation: 1 },
        ],
      }),
    );

    api.whenValidating();

    api.thenRejectedAt('payload.solution[0].rotation');
  });

  it('should_reject_an_unknown_payload_property_when_the_level_is_hexa_sort', () => {
    const api = LevelDocumentSchemaTestApi.create().givenBody(sortWithPayload({ extra: 1 }));

    api.whenValidating();

    api.thenRejectedAt('payload.extra');
  });

  it('should_reject_a_goal_below_one_when_the_level_is_hexa_sort', () => {
    const api = LevelDocumentSchemaTestApi.create().givenBody(sortWithPayload({ goal: 0 }));

    api.whenValidating();

    api.thenRejectedAt('payload.goal');
  });

  it('should_reject_an_unknown_color_when_the_tray_names_one_that_does_not_exist', () => {
    const api = LevelDocumentSchemaTestApi.create().givenBody(
      sortWithTray({ colors: ['red', 'cyan', 'pink'] }),
    );

    api.whenValidating();

    api.thenRejectedAt('payload.tray.colors[2]');
  });

  it('should_reject_duplicate_colors_when_the_tray_repeats_one', () => {
    const api = LevelDocumentSchemaTestApi.create().givenBody(
      sortWithTray({ colors: ['red', 'red', 'cyan'] }),
    );

    api.whenValidating();

    api.thenRejectedAt('payload.tray.colors[1]');
  });

  it('should_reject_a_single_color_when_the_tray_needs_at_least_two', () => {
    const api = LevelDocumentSchemaTestApi.create().givenBody(sortWithTray({ colors: ['red'] }));

    api.whenValidating();

    api.thenRejectedAt('payload.tray.colors');
  });

  it('should_reject_an_out_of_range_seed_when_it_exceeds_thirty_two_bits', () => {
    const api = LevelDocumentSchemaTestApi.create().givenBody(sortWithTray({ seed: 4294967296 }));

    api.whenValidating();

    api.thenRejectedAt('payload.tray.seed');
  });

  it('should_reject_a_stack_size_maximum_above_nine_when_the_tray_asks_for_more', () => {
    const api = LevelDocumentSchemaTestApi.create().givenBody(
      sortWithTray({ stackSize: { min: 1, max: 10 } }),
    );

    api.whenValidating();

    api.thenRejectedAt('payload.tray.stackSize.max');
  });

  it('should_reject_three_move_thresholds_when_exactly_two_are_required', () => {
    const api = LevelDocumentSchemaTestApi.create().givenBody(
      sortWithPayload({ moveThresholds: [20, 15, 10] }),
    );

    api.whenValidating();

    api.thenRejectedAt('payload.moveThresholds');
  });

  it('should_report_every_violation_when_the_document_breaks_several_rules', () => {
    const api = LevelDocumentSchemaTestApi.create().givenBody({
      ...sortWithPayload({ goal: 0 }),
      difficulty: 9,
    });

    api.whenValidating();

    api.thenRejectedAtEvery(['difficulty', 'payload.goal']);
  });
});
