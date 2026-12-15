import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { addCalendarDays, osloTime } from '@/lib/showcase/schedule';
import { displayDate } from './schedule-helpers';
import './booking-agenda.css';
import { useEffect, useRef, useState } from 'react';
import {
  dayTimeline,
  loadCalendarBookings,
  type CalendarEntry,
} from './calendar-bookings';
import { Status } from './BookingPresentation';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';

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
  const [width, setWidth] = useState(810);
  const count = Math.max(4, Math.min(15, Math.floor(width / 54)));

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) =>
      setWidth(entry.contentRect.width),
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
  const { items, ticks } = dayTimeline(rows ?? [], selected);
  const hours = ticks.length - 1;
  const step = Math.max(1, Math.ceil((hours * 54) / Math.max(width - 48, 1)));
  const bookedDates = new Set(
    dates.filter((date) =>
      rows?.some((row) => row.firstDate <= date && row.lastDate >= date),
    ),
  );
  const dateLabel = displayDate(selected, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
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
        {dates.map((date, i) => (
          <button
            type="button"
            key={date}
            className="agenda-day"
            data-other={!date.startsWith(month)}
            style={{ gridColumn: i + 1, gridRow: 1 }}
            data-booked={bookedDates.has(date)}
            aria-label={
              displayDate(date) +
              (bookedDates.has(date) ? ', har bookinger' : '')
            }
            aria-pressed={date === selected}
            aria-current={date === today ? 'date' : undefined}
            onClick={() => choose(date)}
          >
            {displayDate(date, { weekday: 'short' }).replace('.', '')}
            <strong>{Number(date.slice(-2))}</strong>
          </button>
        ))}
      </div>
      <h4 aria-live="polite">{dateLabel}</h4>
      {failed ? (
        <p role="alert">
          Kunne ikke hente bookinger.{' '}
          <button type="button" onClick={reload}>
            Prøv igjen
          </button>
        </p>
      ) : !rows ? (
        <p role="status">Henter bookinger …</p>
      ) : !items.length ? (
        <p>Ingen bookinger denne dagen.</p>
      ) : (
        <>
          <div
            className="agenda-hours"
            style={{ '--hours': ticks.length - 1 } as React.CSSProperties}
          >
            <div className="agenda-ruler" aria-hidden="true">
              {ticks.map((label, i) => (
                <span key={i} style={{ left: (100 * i) / hours + '%' }}>
                  {i === hours ||
                  i === 0 ||
                  (i % step === 0 && hours - i >= step)
                    ? label
                    : null}
                </span>
              ))}
            </div>
            {items.map((row) => {
              const compact = ((width - 48) * row.width) / 100 < 320;
              const details = (
                <div className="agenda-details">
                  <Avatar className="agenda-avatar" aria-hidden="true">
                    {row.customerAvatarUrl && (
                      <AvatarImage
                        src={row.customerAvatarUrl}
                        alt=""
                        referrerPolicy="no-referrer"
                      />
                    )}
                    <AvatarFallback>
                      {row.name
                        .trim()
                        .split(/\s+/)
                        .slice(0, 2)
                        .map((part) => part[0])
                        .join('')}
                    </AvatarFallback>
                  </Avatar>
                  <div className="agenda-customer">
                    <strong>{row.name}</strong>
                    <small>
                      {row.interval}
                      {row.guestCount != null &&
                        ' · ' +
                          row.guestCount +
                          (row.guestCount === 1 ? ' gjest' : ' gjester')}
                    </small>
                  </div>
                  <Status value={row.status} />
                </div>
              );
              return (
                <div
                  className="agenda-entry"
                  key={row.id}
                  data-status={row.status}
                  data-compact={compact}
                >
                  {compact && details}
                  <div className="agenda-track">
                    <div
                      className="agenda-bar"
                      style={{
                        marginLeft: row.left + '%',
                        width: row.width + '%',
                      }}
                    >
                      {!compact && details}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <footer>
            {items.length} {items.length === 1 ? 'booking' : 'bookinger'} ·
            Norsk tid
          </footer>
        </>
      )}
    </section>
  );
}
