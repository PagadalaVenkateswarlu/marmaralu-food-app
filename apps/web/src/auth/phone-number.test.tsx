import { describe, expect, it } from 'vitest';

import { getCountryOptions, parseValidPhoneNumber } from './phone-number';

describe('getCountryOptions', () => {
  it('returns localized calling-code options for the country selector', () => {
    const options = getCountryOptions('en');
    expect(options.find(({ code }) => code === 'IN')).toEqual({
      code: 'IN',
      name: 'India',
      callingCode: '91',
    });
    expect(options[0]?.name.localeCompare(options[1]?.name ?? '', 'en')).toBeLessThanOrEqual(0);
  });
});

describe('parseValidPhoneNumber', () => {
  it('converts a national number with its selected country to E.164', () => {
    expect(parseValidPhoneNumber('98765 43210', 'IN')).toBe('+919876543210');
    expect(parseValidPhoneNumber('(213) 373-4253', 'US')).toBe('+12133734253');
  });

  it('uses the international calling code when a full number is pasted', () => {
    expect(parseValidPhoneNumber('+44 20 7031 3000', 'IN')).toBe('+442070313000');
  });

  it('rejects numbers that are invalid for the selected country', () => {
    expect(parseValidPhoneNumber('12345', 'IN')).toBeNull();
    expect(parseValidPhoneNumber('98765 43210', 'US')).toBeNull();
  });
});
