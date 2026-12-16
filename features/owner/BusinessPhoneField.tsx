import { usePortalLanguage } from '@/features/owner/i18n/Language';
import 'flag-icons/css/flag-icons.min.css';
import { useRef, useState, useEffect } from 'react';
import {
  ChevronsUpDown,
  Search,
  Check,
  CircleAlert,
  CircleCheck,
} from 'lucide-react';
import {
  businessPhone,
  codeFor,
  countries,
  countryFor,
  splitInternational,
} from './business-phone';

function countryList(locale: string) {
  const names = new Intl.DisplayNames([locale], { type: 'region' });
  const regions = [...countries].sort((a, b) =>
    (names.of(a) ?? a).localeCompare(names.of(b) ?? b, locale),
  );
  return { names, regions };
}
const lists = { nb: countryList('nb'), en: countryList('en') };
type Region = (typeof countries)[number];
function Flag({ country }: { country?: Region }) {
  return (
    <span
      aria-hidden="true"
      className={
        country ? `fi fis fi-${country.toLowerCase()}` : 'fi fis fi-xx'
      }
    />
  );
}
function CountryPicker({
  country,
  choose,
}: {
  country?: Region;
  choose: (c: Region) => void;
}) {
  const { translate, language } = usePortalLanguage();
  const { names, regions } = lists[language];
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const term = query.trim().toLowerCase();
  const matches = regions.filter(
    (c) =>
      !term ||
      c.toLowerCase() === term ||
      names.of(c)?.toLowerCase().includes(term) ||
      codeFor(c).startsWith(term.startsWith('+') ? term : '+' + term),
  );
  const results = term
    ? matches
    : [...new Set<Region>([country ?? 'NO', 'NO', 'SE', 'DK', ...matches])];
  useEffect(() => {
    if (open) panel.current?.scrollIntoView({ block: 'nearest' });
  }, [open]);
  useEffect(() => {
    if (open)
      panel.current
        ?.querySelector('[data-active="true"]')
        ?.scrollIntoView({ block: 'nearest' });
  }, [active, query, open]);
  function select(c: Region) {
    setOpen(false);
    choose(c);
  }
  return (
    <div
      className="phone-picker"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(e) => {
        if (open && e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          setOpen(false);
          button.current?.focus();
        }
      }}
    >
      <button
        type="button"
        ref={button}
        className="country-trigger"
        aria-label={translate(
          'Velg land, {0}',
          country ? names.of(country) : translate('ukjent'),
        )}
        aria-expanded={open}
        onClick={() => {
          setQuery('');
          setActive(0);
          setOpen(!open);
        }}
      >
        <Flag country={country} />
        {country ?? '–'}
        <ChevronsUpDown size={15} aria-hidden="true" />
      </button>
      {open && (
        <div ref={panel} className="country-menu">
          <div className="country-search">
            <Search size={18} aria-hidden="true" />
            <input
              autoFocus
              type="search"
              placeholder={translate('Søk etter land eller landskode')}
              aria-label={translate('Søk etter land eller landskode')}
              role="combobox"
              aria-expanded="true"
              aria-controls="business-countries"
              aria-autocomplete="list"
              aria-activedescendant={
                results[active] ? 'country-' + results[active] : undefined
              }
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActive(0);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  if (results[active]) select(results[active]);
                }
                if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                  e.preventDefault();
                  setActive((i) =>
                    Math.max(
                      0,
                      Math.min(
                        results.length - 1,
                        i + (e.key === 'ArrowDown' ? 1 : -1),
                      ),
                    ),
                  );
                }
              }}
            />
          </div>
          <div
            role="listbox"
            id="business-countries"
            aria-label={translate('Land')}
          >
            {results.map((c, i) => (
              <div
                role="option"
                key={c}
                id={'country-' + c}
                aria-selected={country === c}
                data-active={i === active}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => select(c)}
              >
                <Flag country={c} />
                {names.of(c)} <span className="country-code">{codeFor(c)}</span>
                {country === c && <Check size={16} aria-hidden="true" />}
              </div>
            ))}
          </div>
          {!results.length && (
            <p role="status">{translate('Ingen land funnet')}</p>
          )}
        </div>
      )}
    </div>
  );
}

export function BusinessPhoneField({
  serverError,
  initial,
}: {
  serverError: string;
  initial?: string;
}) {
  const { translate } = usePortalLanguage();
  const [original] = useState(() => splitInternational(initial ?? ''));
  const [preferred, setPreferred] = useState<Region>(original?.country ?? 'NO');
  const [code, setCode] = useState(() => codeFor(preferred));
  const [value, setValue] = useState(original?.national ?? initial ?? '');
  const [touched, setTouched] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const country = countryFor(code, preferred);
  // Existing legacy numbers may predate validation. Only validate a changed number.
  const unchanged =
    initial !== undefined &&
    !touched &&
    code === codeFor(original?.country ?? 'NO');
  const normalized = unchanged
    ? initial
    : businessPhone(code, value, preferred);
  const message = !country
    ? translate('Velg et land eller skriv en gyldig landskode.')
    : !normalized && !unchanged
      ? translate('Skriv et gyldig telefonnummer for') + ' ' + code + '.'
      : '';
  function changeNumber(next: string) {
    setTouched(true);
    const international = splitInternational(next);
    if (international) {
      setPreferred(international.country);
      setCode(codeFor(international.country));
      setValue(international.national);
    } else setValue(next);
  }
  return (
    <div
      className="field business-phone"
      role="group"
      aria-labelledby="business-phone-label"
      data-valid={touched || !country ? !!normalized : undefined}
    >
      <span className="business-field-title">
        <span id="business-phone-label">{translate('Telefon')}</span>
        <span className="field-result" role="status">
          {(touched || !country) &&
            (normalized ? (
              <CircleCheck size={16} />
            ) : (
              <>
                <CircleAlert size={15} />
                {country
                  ? translate('Ugyldig nummer')
                  : translate('Ugyldig kode')}
              </>
            ))}
        </span>
      </span>
      <div className="business-phone-row">
        <div className="business-prefix">
          <CountryPicker
            country={country}
            choose={(c) => {
              setPreferred(c);
              setCode(codeFor(c));
              input.current?.focus();
            }}
          />
          <input
            aria-label={translate('Landskode')}
            type="tel"
            autoComplete="tel-country-code"
            required
            value={code}
            placeholder="+47"
            aria-invalid={touched && !country}
            onChange={(e) => {
              const next = e.target.value.replace(/\s/g, '');
              if (/^\+?\d{0,3}$/.test(next))
                setCode(next && !next.startsWith('+') ? '+' + next : next);
            }}
            ref={(node) => {
              node?.setCustomValidity(country ? '' : message);
            }}
            onInvalid={() => setTouched(true)}
          />
        </div>
        <input
          ref={(node) => {
            input.current = node;
            node?.setCustomValidity(country ? message : '');
          }}
          type="tel"
          aria-label={translate('Telefonnummer')}
          autoComplete="tel-national"
          required={!unchanged}
          maxLength={40}
          placeholder={
            country === 'NO'
              ? '912 34 567'
              : country === 'US'
                ? '(000) 000-0000'
                : translate('Telefonnummer')
          }
          aria-invalid={touched && !!country && !normalized}
          aria-describedby={
            touched && message ? 'business-phone-error' : undefined
          }
          value={value}
          onChange={(e) => changeNumber(e.target.value)}
          onInvalid={() => setTouched(true)}
        />
      </div>
      <input type="hidden" name="phoneNumber" value={normalized ?? ''} />
      <div
        className="business-feedback"
        role="alert"
        aria-atomic="true"
        id="business-phone-error"
      >
        {((touched || !country) && message) || serverError}
      </div>
    </div>
  );
}
