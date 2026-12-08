import { PageRequest } from '../../../src/shared/application/page-request';
import { PageRequestTestApi } from '../../support/page-request.test-api';

describe('PageRequest', () => {
  it('should_use_default_limit_and_offset_when_parameters_are_omitted', () => {
    const api = new PageRequestTestApi();

    api.whenCreated();

    api.thenHasLimitAndOffset(50, 0);
  });

  it('should_produce_default_page_when_default_factory_is_called', () => {
    const api = new PageRequestTestApi();

    api.whenDefaultCreated();

    api.thenHasLimitAndOffset(50, 0);
    api.thenEquals(PageRequest.create({ limit: 50, offset: 0 }));
    api.thenDoesNotEqual(PageRequest.create({ limit: 25, offset: 0 }));
  });

  it('should_accept_boundary_limit_and_offset_values_when_within_allowed_range', () => {
    const api = new PageRequestTestApi();

    api.whenCreated({ limit: 100, offset: 0 });

    api.thenHasLimitAndOffset(100, 0);
  });

  it('should_reject_limit_below_minimum_when_limit_is_zero', () => {
    const api = new PageRequestTestApi();

    api.whenCreated({ limit: 0, offset: 0 });

    api.thenFailedWithValidationError(['limit']);
  });

  it('should_reject_limit_above_maximum_when_limit_exceeds_one_hundred', () => {
    const api = new PageRequestTestApi();

    api.whenCreated({ limit: 101, offset: 0 });

    api.thenFailedWithValidationError(['limit']);
  });

  it('should_reject_non_integer_limit_when_fractional_number_is_provided', () => {
    const api = new PageRequestTestApi();

    api.whenCreated({ limit: 10.5 });

    api.thenFailedWithValidationError(['limit']);
  });

  it('should_reject_negative_offset_and_invalid_limit_together_when_both_are_out_of_range', () => {
    const api = new PageRequestTestApi();

    api.whenCreated({ limit: -5, offset: -1 });

    api.thenFailedWithValidationError(['limit', 'offset']);
  });
});
