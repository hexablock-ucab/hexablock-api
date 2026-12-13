import { loadAppConfig } from '../../../src/shared/frameworks/config/app-config';

describe('loadAppConfig', () => {
  it('should_trust_one_proxy_hop_when_no_variable_is_set', () => {
    expect(loadAppConfig({}).trustProxyHops).toBe(1);
  });

  it('should_read_the_proxy_hops_from_the_environment_when_it_is_a_non_negative_integer', () => {
    expect(loadAppConfig({ TRUST_PROXY_HOPS: '0' }).trustProxyHops).toBe(0);
    expect(loadAppConfig({ TRUST_PROXY_HOPS: '2' }).trustProxyHops).toBe(2);
  });

  it('should_throw_naming_the_variable_when_the_proxy_hops_are_invalid', () => {
    expect(() => loadAppConfig({ TRUST_PROXY_HOPS: '-1' })).toThrow(
      'TRUST_PROXY_HOPS must be a non-negative integer',
    );
  });
});
