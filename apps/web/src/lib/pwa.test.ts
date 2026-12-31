import { describe, expect, it } from 'vitest';

import { isPrivatePwaPath } from './pwa';

describe('PWA private cache paths', () => {
  it('excludes authenticated and private routes', () => {
    expect(isPrivatePwaPath('/orders/123')).toBe(true);
    expect(isPrivatePwaPath('/connect/abc')).toBe(true);
    expect(isPrivatePwaPath('/api/payments')).toBe(true);
  });

  it('allows public product and static paths', () => {
    expect(isPrivatePwaPath('/')).toBe(false);
    expect(isPrivatePwaPath('/products')).toBe(false);
    expect(isPrivatePwaPath('/products/123')).toBe(false);
  });
});
