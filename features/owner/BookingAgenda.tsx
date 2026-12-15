import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { addCalendarDays, osloTime } from '@/lib/showcase/schedule';
import { displayDate } from './schedule-helpers';
import './booking-agenda.css';
import { useEffect, useRef, useState } from 'react';
import {
  agendaPeriod,
  type AgendaView,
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

function revealToday(pane: HTMLDivElement | null) {
  const day = pane?.querySelector<HTMLElement>('[aria-current="date"]');
  if (pane && day) {
    pane.scrollTop +=
      day.getBoundingClientRect().top -
      pane.getBoundingClientRect().top -
      (pane.clientHeight - day.offsetHeight) / 2;
  }
}

export function BookingAgenda({ path }: { path: string }) {
  const today = osloTime(new Date()).date;
  const [selected, select] = useState(today);
  const { rows, failed, reload } = useCalendarBookings(path);

  const [active, setActive] = useState<string>();
  const [view, setView] = useState<AgendaView>('week');
  const { first, count, previous, next } = agendaPeriod(selected, view);
  const { days, ticks } = bookingTimeline(rows ?? [], first, count);
  const hours = ticks.length;
  const scroll = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const pane = scroll.current;
    if (!pane) return;
    // Open near daytime while keeping midnight reachable.
    const ruler = pane.querySelector('.agenda-ruler');
    if (ruler) pane.scrollLeft = (ruler.clientWidth * 7) / 24;
  }, [rows]);
  useEffect(() => {
    if (selected === today) revealToday(scroll.current);
    else if (scroll.current) scroll.current.scrollTop = 0;
  }, [selected, today, view, rows]);

  const entries = days.flatMap((day) => day.items);
  const current = entries.find((item) => item.id === active);
  const total = new Set(entries.map((item) => item.id)).size;
  const month = selected.slice(0, 7);
  const periodName = view === 'week' ? 'uke' : 'måned';
  const title =
    view === 'month'
      ? displayDate(selected, { month: 'long', year: 'numeric' })
      : displayDate(first, { day: 'numeric', month: 'short' }) +
        ' – ' +
        displayDate(addCalendarDays(first, 6), {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        });
  return (
    <section className="booking-agenda" aria-label="Bookingoversikt">
      <header>
        <label>
          <span aria-live="polite">{title}</span>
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
        <div className="agenda-switch" role="group" aria-label="Vis periode">
          {(['week', 'month'] as const).map((mode) => (
            <button
              type="button"
              key={mode}
              aria-pressed={view === mode}
              onClick={() => setView(mode)}
            >
              {mode === 'week' ? 'Uke' : 'Måned'}
            </button>
          ))}
        </div>
        <button
          type="button"
          aria-label={'Forrige ' + periodName}
          onClick={() => select(previous)}
        >
          <ChevronLeft size={18} />
        </button>
        <button
          type="button"
          onClick={() => {
            if (selected === today) revealToday(scroll.current);
            else select(today);
          }}
        >
          I dag
        </button>
        <button
          type="button"
          aria-label={'Neste ' + periodName}
          onClick={() => select(next)}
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
            ref={scroll}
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
                            left: ((row.start / 60) * 100) / hours + '%',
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
