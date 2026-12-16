'use client';
import { usePortalLanguage } from '@/features/owner/i18n/Language';

import { useEffect, useState } from 'react';
import { TravelMap } from '@/components/map/TravelMap';
import { isCoordinates, type EventLocation } from '@/domain';
import { api, errorMessage } from '@/lib/booking/client';
import type { RouteStop, Settings } from '@/lib/booking/types';
import { detailsFromLocation } from './TruckLocationForm';
import { startKey, endKey } from '@/lib/booking/route-time';
import { RouteCalendar } from './RouteCalendar';
import { displayDate } from './schedule-helpers';

type Props = {
  settings: Settings;
  home?: string | null;
  path: string;
  onSaved: (settings: Settings) => void;
  onDirty: (value: boolean) => void;
  onBusy: (value: boolean) => void;
  editHome: () => void;
};

const blank: EventLocation = { source: 'map', label: '' };

export function RoutePlanner({
  settings,
  home,
  path,
  onSaved,
  onDirty,
  onBusy,
  editHome,
}: Props) {
  const { translate, locale } = usePortalLanguage();
  const format = (date: string) =>
    displayDate(
      date,
      { day: 'numeric', month: 'short', year: 'numeric' },
      locale,
    );
  const stops = settings.routeStops ?? [];
  const [editing, setEditing] = useState<number | null>(null);
  const [city, setCity] = useState('');
  const [timeInput, setTimeInput] = useState('');
  const minutes = Number(timeInput);
  const validMinutes =
    Number.isInteger(minutes) && minutes >= 1 && minutes <= 60;
  const [allDay, setAllDay] = useState(true);
  const [fromTime, setFromTime] = useState('09:00');
  const [toTime, setToTime] = useState('17:00');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [location, setLocation] = useState<EventLocation>(blank);
  const [busy, setBusy] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const remaining = stops.filter((_, i) => i !== editing);
  const period = { from, to, ...(!allDay && { fromTime, toTime }) };
  const invalidTime =
    !allDay && (!fromTime || !toTime || (from === to && fromTime >= toTime));
  const overlap =
    from &&
    to &&
    !invalidTime &&
    remaining.find(
      (stop) =>
        startKey(stop) < endKey(period) && startKey(period) < endKey(stop),
    );
  useEffect(() => {
    onDirty(editing !== null);
    return () => onDirty(false);
  }, [editing, onDirty]);

  function edit(index: number | null) {
    const stop = index === null ? undefined : stops[index];
    setEditing(index);
    setCity(stop?.city ?? '');
    setTimeInput(String(stop?.serviceMinutes ?? settings.serviceMinutes));
    setAllDay(!stop?.fromTime);
    setFromTime(stop?.fromTime ?? '09:00');
    setToTime(stop?.toTime ?? '17:00');
    setFrom(stop?.from ?? '');
    setTo(stop?.to ?? '');
    setLocation(
      stop
        ? { source: 'map', label: stop.label, coordinates: stop.coordinates }
        : blank,
    );
    setError('');
    setNotice('');
    setResolving(false);
  }

  async function save(routeStops: RouteStop[]) {
    setBusy(true);
    onBusy(true);
    setError('');
    try {
      const result = await api<{ data: Settings }>(path, {
        method: 'PATCH',
        body: JSON.stringify({
          routeStops: routeStops.sort((a, b) =>
            startKey(a).localeCompare(startKey(b)),
          ),
        }),
      });
      onSaved(result.data);
      edit(null);
      setNotice('Ruteplanen er lagret.');
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
      onBusy(false);
    }
  }

  return (
    <section className="service-card service-form owner-settings-form">
      <h2>
        {translate('Fast lokasjon ·')} {home || translate('Se innstillinger')}
      </h2>
      <p>
        {translate('På dager uten rutestopp gjelder')} {settings.serviceMinutes}{' '}
        {translate(
          'min kjøretid fra den faste lokasjonen. Hvert stopp har sin egen kjøretidsgrense. På stoppdager kan kunder bare bestille i de oppgitte tidsrommene innenfor åpningstidene.',
        )}
      </p>
      <div className="service-actions">
        <button
          data-tone="secondary"
          className="button button-secondary"
          disabled={busy}
          onClick={editHome}
        >
          {translate('Endre fast lokasjon og kjøretid')}
        </button>
      </div>
      <h2>{translate('Rutestopp')}</h2>
      {notice && <p role="status">{translate(notice)}</p>}
      {error && (
        <p className="service-banner error" role="alert">
          {translate(error)}
        </p>
      )}
      {editing === null ? (
        <>
          {!stops.length && <p>{translate('Ingen planlagte stopp.')}</p>}
          {stops.map((stop, i) => (
            <div
              className="service-actions"
              key={stop.from + (stop.fromTime ?? '')}
            >
              <div>
                <strong>{stop.label}</strong>
                <br />
                {format(stop.from)} {stop.fromTime} – {format(stop.to)}{' '}
                {stop.toTime} · {stop.serviceMinutes} min
              </div>
              <button
                data-tone="secondary"
                className="button button-secondary"
                onClick={() => edit(i)}
              >
                {translate('Rediger')}
              </button>
            </div>
          ))}
          <button
            data-tone="primary"
            className="button button-primary"
            onClick={() => edit(stops.length)}
          >
            {translate('Legg til rutestopp')}
          </button>
        </>
      ) : (
        <>
          <RouteCalendar
            from={from}
            to={to}
            stops={remaining}
            onChange={(start, end) => {
              setFrom(start);
              setTo(end);
            }}
          />
          <label className="service-actions">
            <input
              type="checkbox"
              checked={allDay}
              onChange={(e) => setAllDay(e.target.checked)}
            />
            {translate('Hele dagen')}
          </label>
          {!allDay && (
            <p>
              {translate(
                'Norsk tid fra ankomst på startdatoen til avreise på sluttdatoen.',
              )}
            </p>
          )}
          {!allDay && (
            <div className="service-actions">
              <label className="field">
                {translate('Fra kl.')}
                <input
                  type="time"
                  value={fromTime}
                  required
                  onChange={(e) => setFromTime(e.target.value)}
                />
              </label>
              <label className="field">
                {translate('Til kl.')}
                <input
                  type="time"
                  value={toTime}
                  required
                  onChange={(e) => setToTime(e.target.value)}
                />
              </label>
            </div>
          )}
          <label className="field">
            {translate('Maksimal kjøretid for stoppet (min)')}
            <input
              type="number"
              min="1"
              max="60"
              step="1"
              value={timeInput}
              onChange={(e) => setTimeInput(e.target.value)}
            />
          </label>
          {!validMinutes && (
            <p role="alert">
              {translate('Velg mellom 1 og 60 hele minutter.')}
            </p>
          )}
          {invalidTime && (
            <p role="alert">
              {translate('Velg et sluttidspunkt etter ankomst.')}
            </p>
          )}
          {to && from > to ? (
            <p role="alert">
              {translate('Sluttdato må være på eller etter startdato.')}
            </p>
          ) : (
            overlap && (
              <p role="alert">
                {translate('Perioden overlapper stoppet ved')} {overlap.label}.
              </p>
            )
          )}
          <TravelMap
            serviceMinutes={minutes}
            location={location}
            onLocationChange={(next) => {
              setLocation(next);
              setCity(detailsFromLocation(next).city ?? '');
            }}
            showLocationSearch
            separateSearch
            reverseProvider="osm"
            searchProvider="osm"
            onLocationLookupPending={setResolving}
            compact
          />
          <p>
            {location.label ||
              translate('Søk etter en adresse eller velg et punkt på kartet.')}
          </p>
          <label className="field">
            {translate('Stedsnavn som vises til kunder')}
            <input
              value={city}
              maxLength={100}
              placeholder={translate('F.eks. Trondheim')}
              onChange={(e) => setCity(e.target.value)}
            />
          </label>
          <p>
            {translate(
              'Stedet, kartpunktet, kjøretiden og tidspunktene blir synlige for kunder.',
            )}
          </p>
          <p>
            {translate(
              'Eksisterende bookinger flyttes ikke. Sjekk kalenderen før du lagrer.',
            )}
          </p>
          <div className="service-actions">
            <button
              data-tone="neutral"
              className="button button-secondary"
              disabled={busy}
              onClick={() => edit(null)}
            >
              {translate('Avbryt')}
            </button>
            {stops[editing] && (
              <button
                data-tone="danger"
                className="button button-secondary"
                disabled={busy}
                onClick={() => {
                  if (window.confirm(translate('Fjerne dette rutestoppet?')))
                    void save(remaining);
                }}
              >
                {translate('Fjern stopp')}
              </button>
            )}
            <button
              data-tone="primary"
              className="button button-primary"
              disabled={
                busy ||
                resolving ||
                !city.trim() ||
                !validMinutes ||
                !from ||
                !to ||
                from > to ||
                invalidTime ||
                !!overlap ||
                !location.label.trim() ||
                !isCoordinates(location.coordinates)
              }
              onClick={() => {
                if (location.coordinates)
                  void save([
                    ...remaining,
                    {
                      ...period,
                      city: city.trim(),
                      serviceMinutes: minutes,
                      label: location.label,
                      coordinates: location.coordinates,
                    },
                  ]);
              }}
            >
              {busy ? translate('Lagrer …') : translate('Lagre stopp')}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
