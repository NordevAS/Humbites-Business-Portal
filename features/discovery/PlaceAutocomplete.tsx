'use client';
import { usePortalLanguage } from '@/features/owner/i18n/Language';
import {
  useEffect,
  useId,
  useRef,
  useState,
  type InputHTMLAttributes,
  type KeyboardEvent,
} from 'react';
import type { EventLocation } from '@/domain';
import { Icon } from '@/components/Icon';
import { suggestPlaces } from './places';
import { useAddressSuggestions } from './useAddressSuggestions';
import type { OsmAddressSuggestion } from '@/lib/places/osm-search';
import styles from './PlaceAutocomplete.module.css';

export function PlaceAutocomplete({
  location,
  onChange,
  variant = 'search',
  label = 'HVOR?',
  required = false,
  inputProps = {},
  showPresets = true,
  searchProvider = 'kartverket',
  onUseMyLocation,
  locating = false,
  standalone = false,
}: {
  location: EventLocation;
  onChange: (location: EventLocation) => void;
  /** Booking fields reuse the same selection rules with their validation identity. */
  variant?: 'search' | 'field';
  label?: string;
  required?: boolean;
  inputProps?: Pick<
    InputHTMLAttributes<HTMLInputElement>,
    'id' | 'aria-invalid' | 'aria-describedby'
  >;
  showPresets?: boolean;
  searchProvider?: 'kartverket' | 'osm';
  onUseMyLocation?: () => void;
  locating?: boolean;
  standalone?: boolean;
}) {
  const { translate } = usePortalLanguage();
  const generatedId = useId();
  const id = inputProps.id ?? generatedId;
  const [open, setOpen] = useState(false);
  const expanded =
    open &&
    (!standalone ||
      (!location.coordinates && location.label.trim().length >= 3));
  const [active, setActive] = useState(-1);
  const root = useRef<HTMLDivElement>(null);
  const options = useRef<HTMLUListElement>(null);
  const addressSearch = useAddressSuggestions(
    location.label,
    expanded && !location.coordinates,
    searchProvider,
  );
  const suggestions = [
    ...(showPresets ? suggestPlaces(location.label) : []).map((place) => ({
      id: place.city,
      label: place.label,
      title: place.city,
      detail: 'Sentrum · eksempelsted',
      coordinates: place.coordinates,
      source: 'preset' as const,
    })),
    ...addressSearch.suggestions.map((place) => ({
      ...place,
      title: place.label,
      detail:
        searchProvider === 'osm'
          ? 'Adresse · OpenStreetMap'
          : 'Adresse · Kartverket',
      source: 'manual' as const,
    })),
  ];
  useEffect(() => {
    if (active >= 0)
      options.current?.children[active]?.scrollIntoView({ block: 'nearest' });
  }, [active]);
  useEffect(() => {
    if (!open) return;
    function closeOutside(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !root.current?.contains(event.target)
      ) {
        setOpen(false);
        setActive(-1);
      }
    }
    document.addEventListener('pointerdown', closeOutside, true);
    return () =>
      document.removeEventListener('pointerdown', closeOutside, true);
  }, [open]);
  function choose(index: number) {
    const place = suggestions[index];
    if (!place) return;
    onChange({
      label: place.label,
      coordinates: { ...place.coordinates },
      source: place.source,
      addressDetails:
        'addressDetails' in place
          ? (place as OsmAddressSuggestion).addressDetails
          : undefined,
    });
    setOpen(false);
    setActive(-1);
  }
  function navigate(event: KeyboardEvent<HTMLInputElement>) {
    if (standalone && event.key === 'Enter') {
      event.preventDefault();
      if (expanded && active >= 0) choose(active);
      return;
    }
    if (event.key === 'Escape') {
      setOpen(false);
      setActive(-1);
      return;
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      setOpen(true);
      setActive((current) =>
        suggestions.length
          ? current < 0
            ? event.key === 'ArrowDown'
              ? 0
              : suggestions.length - 1
            : (current +
                (event.key === 'ArrowDown' ? 1 : suggestions.length - 1)) %
              suggestions.length
          : -1,
      );
    } else if (event.key === 'Enter' && open && active >= 0) {
      event.preventDefault();
      choose(active);
    }
  }
  return (
    <div
      ref={root}
      className={`${styles.root} ${variant === 'field' ? styles.field : ''} ${standalone ? styles.standalone : ''}`}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <div className={styles.searchControl}>
        {standalone && (
          <label className={styles.addressCaption} htmlFor={id}>
            {translate(label)}
            {required && <b> *</b>}
          </label>
        )}
        <label
          className={
            standalone
              ? styles.addressLabel
              : variant === 'field'
                ? 'field'
                : 'search-field location-field'
          }
          htmlFor={id}
        >
          {variant === 'search' && (
            <Icon name={standalone ? 'search' : 'pin'} size={20} />
          )}
          <span>
            {!standalone && (
              <span
                className={variant === 'search' ? 'field-caption' : undefined}
              >
                {translate(label)}
                {required && <b> *</b>}
              </span>
            )}
            <input
              {...inputProps}
              id={id}
              name="place"
              autoComplete="off"
              role="combobox"
              aria-autocomplete="list"
              aria-expanded={expanded}
              aria-controls={`${id}-suggestions`}
              aria-activedescendant={
                expanded && active >= 0 && active < suggestions.length
                  ? `${id}-option-${active}`
                  : undefined
              }
              aria-describedby={[inputProps['aria-describedby'], `${id}-hint`]
                .filter(Boolean)
                .join(' ')}
              aria-label={
                standalone
                  ? translate(label)
                  : variant === 'search'
                    ? translate('Sted eller by')
                    : undefined
              }
              placeholder={
                standalone
                  ? translate('Søk etter gateadresse eller sted')
                  : searchProvider === 'osm'
                    ? translate('Søk etter adresse eller sted i hele verden')
                    : translate('Søk etter adresse eller by i Norge')
              }
              maxLength={180}
              value={location.label}
              onFocus={() => setOpen(true)}
              onKeyDown={navigate}
              onChange={(event) => {
                onChange({ label: event.target.value, source: 'manual' });
                setOpen(true);
                setActive(-1);
              }}
            />
          </span>
        </label>
        {onUseMyLocation && (
          <button
            type="button"
            className={styles.locationButton}
            onClick={() => {
              setOpen(false);
              setActive(-1);
              onUseMyLocation();
            }}
            disabled={locating}
            aria-label={
              locating
                ? translate('Posisjonsoppslag pågår')
                : translate('Bruk min posisjon')
            }
            title={
              locating
                ? translate('Posisjonsoppslag pågår')
                : translate('Bruk min posisjon')
            }
          >
            <svg
              viewBox="0 0 32 32"
              aria-hidden="true"
              className={locating ? styles.locationButtonBusy : undefined}
            >
              <circle cx="16" cy="16" r="8.5" />
              <circle cx="16" cy="16" r="3" />
              <path d="M16 2v6m0 16v6M2 16h6m16 0h6" />
              <path d="m9.5 9.5 2.1 2.1m8.8 8.8 2.1 2.1m0-13-2.1 2.1m-8.8 8.8-2.1 2.1" />
            </svg>
          </button>
        )}
      </div>
      <span id={`${id}-hint`} className="sr-only">
        {searchProvider === 'osm'
          ? translate(
              'Skriv minst tre tegn for adressesøk basert på OpenStreetMap. Velg et forslag med piltastene og Enter, eller velg et kartpunkt.',
            )
          : translate(
              'Skriv minst tre tegn for adressesøk i Norge. Velg et forslag med piltastene og Enter. Eksempelsteder er merket, og du kan også velge kartpunkt.',
            )}
      </span>
      {expanded && (
        <div className={styles.popup}>
          {!standalone && (
            <p className={styles.hint}>
              {searchProvider === 'osm'
                ? translate('Velg adresse eller sted fra OpenStreetMap')
                : translate('Velg adresse eller eksempelsted')}
            </p>
          )}
          <ul
            ref={options}
            id={`${id}-suggestions`}
            role="listbox"
            aria-label="Stedsforslag"
          >
            {suggestions.map((place, index) => (
              <li
                id={`${id}-option-${index}`}
                key={place.id}
                role="option"
                aria-selected={index === active}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(index)}
              >
                <strong>{place.title}</strong>
                {standalone ? (
                  <Icon name="pin" size={16} />
                ) : (
                  <span>{translate(place.detail)}</span>
                )}
              </li>
            ))}
          </ul>
          {addressSearch.loading && (
            <p className={styles.hint} role="status">
              {searchProvider === 'osm'
                ? translate('Søker i OpenStreetMap …')
                : translate('Søker etter adresser i Norge …')}
            </p>
          )}
          {addressSearch.error && (
            <p className={styles.hint} role="status">
              {translate(addressSearch.error)}
            </p>
          )}
          {!addressSearch.loading &&
            !addressSearch.error &&
            suggestions.length === 0 && (
              <p className={styles.hint} role="status">
                {location.label.trim().length < 3
                  ? translate('Skriv minst tre tegn for å søke.')
                  : translate(
                      'Ingen adressetreff. Prøv gatenavn og by, eller velg sted på kartet.',
                    )}
              </p>
            )}
        </div>
      )}
      {searchProvider !== 'osm' && (
        <span className={styles.attribution}>
          {translate('Adressedata:')}{' '}
          <>
            <a
              href="https://www.kartverket.no/"
              target="_blank"
              rel="noreferrer"
            >
              © Kartverket
            </a>{' '}
            ·{' '}
            <a
              href="https://creativecommons.org/licenses/by/4.0/"
              target="_blank"
              rel="noreferrer"
            >
              CC BY 4.0
            </a>
          </>
        </span>
      )}
    </div>
  );
}
