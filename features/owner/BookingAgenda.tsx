import { useEffect, useState } from 'react';
import { loadCalendarBookings, type CalendarEntry } from './calendar-bookings';
import { statusLabel } from '@/lib/booking/types';

export function useCalendarBookings(path: string, month: string) {
  const [entries, setEntries] = useState<CalendarEntry[]>();
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    loadCalendarBookings(path, signal)
      .then((rows) => {
        if (!signal.aborted) setEntries(rows);
      })
      .catch(() => {
        if (!signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [path, retry]);
  return {
    rows: entries?.filter(
      (row) =>
        row.firstDate.slice(0, 7) <= month && row.lastDate.slice(0, 7) >= month,
    ),
    failed,
    reload: () => {
      setFailed(false);
      setRetry((n) => n + 1);
    },
  };
}

type Props = ReturnType<typeof useCalendarBookings> & {
  selected: string;
  onSelect: (date: string) => void;
  month: string;
};

export function BookingAgenda({
  rows,
  failed,
  reload,
  selected,
  onSelect,
  month,
}: Props) {
  return (
    <section className="booking-agenda" aria-label="Månedens bookinger">
      <h4>Bookinger {rows && '(' + rows.length + ')'}</h4>
      {failed ? (
        <div role="alert">
          Kunne ikke hente bookinger.{' '}
          <button type="button" className="schedule-add" onClick={reload}>
            Prøv igjen
          </button>
        </div>
      ) : !rows ? (
        <p role="status">Henter bookinger …</p>
      ) : !rows.length ? (
        <p>Ingen bookinger denne måneden.</p>
      ) : (
        rows.map((row) => (
          <button
            type="button"
            key={row.id}
            className="agenda-row"
            data-status={row.status}
            aria-pressed={row.firstDate <= selected && row.lastDate >= selected}
            onClick={() =>
              onSelect(
                row.firstDate.startsWith(month) ? row.firstDate : month + '-01',
              )
            }
          >
            <strong>{row.name}</strong>
            <span>{row.time}</span>
            <small>{statusLabel[row.status]}</small>
          </button>
        ))
      )}
    </section>
  );
}
