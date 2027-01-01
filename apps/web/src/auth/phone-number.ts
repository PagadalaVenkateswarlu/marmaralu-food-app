import { getCountries, getCountryCallingCode, parsePhoneNumberFromString } from 'libphonenumber-js';
import type { CountryCode } from 'libphonenumber-js';

export type CountryOption = { code: CountryCode; name: string; callingCode: string };

export function parseValidPhoneNumber(value: string, country: CountryCode): string | null {
  const parsedPhoneNumber = parsePhoneNumberFromString(value, country);
  return parsedPhoneNumber?.isValid() ? parsedPhoneNumber.number : null;
}

export function getCountryOptions(locale: string): CountryOption[] {
  const names = new Intl.DisplayNames([locale], { type: 'region' });
  return getCountries()
    .map((code) => ({
      code,
      name: names.of(code) ?? code,
      callingCode: getCountryCallingCode(code),
    }))
    .sort((left, right) => left.name.localeCompare(right.name, locale));
}
