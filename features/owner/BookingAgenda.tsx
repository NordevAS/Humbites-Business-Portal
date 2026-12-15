import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { addCalendarDays, osloTime } from '@/lib/showcase/schedule';
import { displayDate } from './schedule-helpers';
import './booking-agenda.css';
import { useEffect, useRef, useState } from 'react';
import {
  timelinePosition,
  loadCalendarBookings,
  type CalendarEntry,
} from './calendar-bookings';
import { statusLabel } from '@/lib/booking/types';

function useCalendarBookings(path: string) {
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
    rows: entries,
    failed,
    reload: () => {
      setFailed(false);
      setRetry((n) => n + 1);
    },
  };
}

export function BookingAgenda({ path }: { path: string }) {
  const today = osloTime(new Date()).date;
  const [selected, select] = useState(today);
  const { rows, failed, reload } = useCalendarBookings(path);
  const grid = useRef<HTMLDivElement>(null);
  const [count, setCount] = useState(15);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) =>
      setCount(
        Math.max(4, Math.min(15, Math.floor(entry.contentRect.width / 54))),
      ),
    );
    observer.observe(grid.current!);
    return () => observer.disconnect();
  }, []);
  const start = addCalendarDays(
    selected,
    -Math.min(Number(selected.slice(-2)) - 1, Math.floor(count / 2)),
  );
  const [first, setFirst] = useState<string>();
  const visibleStart =
    first && first <= selected && addCalendarDays(first, count) > selected
      ? first
      : start;
  const dates = Array.from({ length: count }, (_, i) =>
    addCalendarDays(visibleStart, i),
  );
  const month = selected.slice(0, 7);
  const items = rows?.flatMap((row) => {
    const position = timelinePosition(row, dates);
    return position ? [{ ...row, ...position }] : [];
  });
  function choose(date: string) {
    setFirst(visibleStart);
    select(date);
  }
  function move(amount: number) {
    const next = addCalendarDays(visibleStart, amount);
    setFirst(next);
    select(next);
  }
  return (
    <section className="booking-agenda" aria-label="Bookingoversikt">
      <header>
        <label>
          {displayDate(selected, { month: 'long', year: 'numeric' })}
          <ChevronDown size={19} />
          <input
            type="month"
            aria-label="Velg måned i bookingoversikten"
            value={month}
            onClick={(e) => e.currentTarget.showPicker?.()}
            onChange={(e) => {
              if (/^[1-9][0-9]{3}-[0-9]{2}$/.test(e.target.value)) {
                setFirst(undefined);
                select(e.target.value + '-01');
              }
            }}
          />
        </label>
        <button
          type="button"
          aria-label="Forrige periode"
          onClick={() => move(-count)}
        >
          <ChevronLeft size={18} />
        </button>
        <button
          type="button"
          onClick={() => {
            setFirst(undefined);
            select(today);
          }}
        >
          I dag
        </button>
        <button
          type="button"
          aria-label="Neste periode"
          onClick={() => move(count)}
        >
          <ChevronRight size={18} />
        </button>
      </header>
      <div
        ref={grid}
        className="agenda-grid"
        style={{ gridTemplateColumns: 'repeat(' + count + ', minmax(0, 1fr))' }}
      >
        <div
          className="agenda-highlight"
          style={{
            gridColumn: dates.indexOf(selected) + 1,
            gridRow: '1 / ' + ((items?.length || 1) + 2),
          }}
        />
        {dates.map((date, i) => (
          <button
            type="button"
            key={date}
            className="agenda-day"
            data-other={!date.startsWith(month)}
            style={{ gridColumn: i + 1, gridRow: 1 }}
            aria-label={displayDate(date)}
            aria-pressed={date === selected}
            aria-current={date === today ? 'date' : undefined}
            onClick={() => choose(date)}
          >
            {displayDate(date, { weekday: 'short' }).replace('.', '')}
            <strong>{Number(date.slice(-2))}</strong>
          </button>
        ))}
        {items?.map((row, i) => {
          const active = row.firstDate <= selected && row.lastDate >= selected;
          return (
            <button
              key={row.id}
              type="button"
              className="agenda-pill"
              data-status={row.status}
              aria-pressed={active}
              style={{
                gridColumn: row.column + ' / span ' + row.span,
                gridRow: i + 2,
              }}
              onClick={() => choose(dates[row.start])}
              title={
                row.name + ' · ' + row.time + ' · ' + statusLabel[row.status]
              }
            >
              <span aria-hidden="true">
                {row.name
                  .trim()
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((part) => part[0])
                  .join('')}
              </span>
              <strong>{row.name}</strong>
              <small>{row.time}</small>
              <span className="sr-only">{statusLabel[row.status]}</span>
            </button>
          );
        })}
      </div>
      {failed ? (
        <p role="alert">
          Kunne ikke hente bookinger.{' '}
          <button type="button" onClick={reload}>
            Prøv igjen
          </button>
        </p>
      ) : !items ? (
        <p role="status">Henter bookinger …</p>
      ) : !items.length ? (
        <p>Ingen bookinger i denne perioden.</p>
      ) : (
        <footer>
          {items.length} {items.length === 1 ? 'booking' : 'bookinger'} · Norsk
          tid
          {Object.entries(statusLabel).map(([key, label]) => (
            <span key={key} data-status={key}>
              {label}
            </span>
          ))}
        </footer>
      )}
    </section>
  );
}
