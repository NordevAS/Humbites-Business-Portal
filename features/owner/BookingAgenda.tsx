import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { addCalendarDays, osloTime } from '@/lib/showcase/schedule';
import { displayDate } from './schedule-helpers';
import './booking-agenda.css';
import { useEffect, useState } from 'react';
import {
  bookingTimeline,
  loadCalendarBookings,
  type CalendarEntry,
} from './calendar-bookings';
import { Status, ownerStatus } from './BookingPresentation';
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

  const [active, setActive] = useState<string>();
  const { days, ticks, from, hours } = bookingTimeline(rows ?? [], selected);
  const entries = days.flatMap((day) => day.items);
  const current = entries.find((item) => item.id === active);
  const total = new Set(entries.map((item) => item.id)).size;
  const month = selected.slice(0, 7);
  function move(amount: number) {
    select(addCalendarDays(selected, amount));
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
                select(e.target.value + '-01');
              }
            }}
          />
        </label>
        <button
          type="button"
          aria-label="Forrige periode"
          onClick={() => move(-7)}
        >
          <ChevronLeft size={18} />
        </button>
        <button
          type="button"
          onClick={() => {
            select(today);
          }}
        >
          I dag
        </button>
        <button
          type="button"
          aria-label="Neste periode"
          onClick={() => move(7)}
        >
          <ChevronRight size={18} />
        </button>
      </header>
      {failed ? (
        <p role="alert">
          Kunne ikke hente bookinger.{' '}
          <button type="button" onClick={reload}>
            Prøv igjen
          </button>
        </p>
      ) : !rows ? (
        <p role="status">Henter bookinger …</p>
      ) : (
        <>
          <div
            className="agenda-scroll"
            role="region"
            aria-label="Bookinger etter dato og klokkeslett"
            tabIndex={0}
          >
            <div
              className="agenda-hours"
              style={{ '--hours': hours } as React.CSSProperties}
            >
              <div className="agenda-head">
                <span className="agenda-corner">Dato</span>
                <div className="agenda-ruler">
                  {ticks.map((label, i) => (
                    <span key={label} style={{ left: (100 * i) / hours + '%' }}>
                      {label}
                    </span>
                  ))}
                </div>
              </div>
              {days.map(({ date, items, lanes }) => (
                <div className="agenda-row" key={date}>
                  <time
                    className="agenda-day"
                    dateTime={date}
                    aria-current={date === today ? 'date' : undefined}
                  >
                    {displayDate(date, { weekday: 'short' }).replace('.', '')}
                    <strong>
                      {displayDate(date, { day: 'numeric', month: 'short' })}
                    </strong>
                  </time>
                  <div className="agenda-track" style={{ height: lanes * 68 }}>
                    {items.map((row) => (
                      <button
                        type="button"
                        className="agenda-bar"
                        key={row.id}
                        aria-label={
                          row.name +
                          ', ' +
                          row.time +
                          ', ' +
                          ownerStatus[row.status]
                        }
                        title={
                          row.name +
                          ' · ' +
                          row.interval +
                          ' · ' +
                          ownerStatus[row.status]
                        }
                        aria-pressed={active === row.id}
                        onClick={() =>
                          setActive(active === row.id ? undefined : row.id)
                        }
                        style={
                          {
                            left: ((row.start / 60 - from) * 100) / hours + '%',
                            width:
                              ((row.right - row.start) * 100) / (60 * hours) +
                              '%',
                            top: row.lane * 68 + 6,
                            '--hue': row.hue,
                          } as React.CSSProperties
                        }
                      >
                        <span className="agenda-details">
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
                          <span className="agenda-customer">
                            <strong>{row.name}</strong>
                            <small>{row.interval}</small>
                          </span>
                          <Status value={row.status} />
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
          <footer aria-live="polite">
            {current ? (
              <>
                <strong>{current.name}</strong>
                {current.time}
                {current.guestCount != null && (
                  <span>
                    {current.guestCount}{' '}
                    {current.guestCount === 1 ? 'gjest' : 'gjester'}
                  </span>
                )}
                <Status value={current.status} />
              </>
            ) : (
              <>
                {total} {total === 1 ? 'booking' : 'bookinger'} · Norsk tid
              </>
            )}
          </footer>
        </>
      )}
    </section>
  );
}
