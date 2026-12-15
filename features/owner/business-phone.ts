import metadata from 'libphonenumber-js/metadata.max.json';
import {
  getCountries,
  getCountryCallingCode,
  parsePhoneNumberFromString,
  type CountryCode,
} from 'libphonenumber-js/max';

export const countries = getCountries();
export const codeFor = (country: CountryCode) =>
  '+' + getCountryCallingCode(country);

export function countryFor(code: string, preferred: CountryCode) {
  if (codeFor(preferred) === code) return preferred;
  const primary = metadata.country_calling_codes[code.slice(1)]?.[0];
  return primary && codeFor(primary) === code ? primary : undefined;
}

export function businessPhone(
  code: string,
  value: string,
  preferred: CountryCode,
) {
  const country = countryFor(code, preferred);
  if (!country || !/^[0-9\p{Zs}]+$/u.test(value)) return;
  const digits = value.replace(/\p{Zs}/gu, '');
  if (!digits || digits.startsWith('00')) return;
  const number = parsePhoneNumberFromString(digits, {
    defaultCountry: country,
    extract: false,
  });
  if (
    number?.isValid() &&
    '+' + number.countryCallingCode === code &&
    (number.nationalNumber === digits ||
      number.formatNational().replace(/\D/g, '') === digits)
  )
    return number.number;
}

export function splitInternational(value: string) {
  const compact = value.replace(/\p{Zs}/gu, '').replace(/^00/, '+');
  if (!/^\+[1-9]\d{1,14}$/.test(compact)) return;
  const parsed = parsePhoneNumberFromString(compact, { extract: false });
  if (!parsed?.country || !parsed.isValid() || parsed.number !== compact)
    return;
  return { country: parsed.country, national: String(parsed.nationalNumber) };
}
