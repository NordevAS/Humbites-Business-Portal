import { usePortalLanguage } from '@/features/owner/i18n/Language';
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { addCalendarDays, osloTime } from '@/lib/showcase/schedule';
import { displayDate } from './schedule-helpers';
import './booking-agenda.css';
import { useEffect, useRef, useState } from 'react';
import {
  agendaPeriod,
  calendarTime,
  type AgendaView,
  bookingTimeline,
  loadCalendarBookings,
} from './calendar-bookings';
import { BookingTravel } from './BookingTravel';
import { BookingPanel, type BookingActions } from './BookingPanel';
import { useBookingStatuses } from './useBookingStatuses';
import { Status } from './BookingPresentation';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';

export function useCalendarBookings(path: string, revision: number) {
  const [entries, setEntries] =
    useState<Awaited<ReturnType<typeof loadCalendarBookings>>>();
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
  }, [path, retry, revision]);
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
    pane.scrollLeft +=
      day.getBoundingClientRect().left -
      pane.getBoundingClientRect().left -
      (pane.clientWidth - day.offsetWidth) / 2;
  }
}

export function BookingAgenda({
  path,
  revision,
  home,
  delegated,
  ...actions
}: {
  delegated: boolean;
  path: string;
  revision: number;
  home: import('@/domain').EventLocation;
} & BookingActions) {
  const { translate, locale } = usePortalLanguage();
  const today = osloTime(new Date()).date;
  const [selected, select] = useState(today);
  const { rows, failed, reload } = useCalendarBookings(path, revision);

  const [active, setActive] = useState<string>();
  const [view, setView] = useState<AgendaView>('week');
  const { first, count, previous, next } = agendaPeriod(selected, view);
  const { days, ticks, focusMinute } = bookingTimeline(
    rows ?? [],
    first,
    count,
  );
  const hours = ticks.length;
  const loaded = !!rows;
  const scroll = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const pane = scroll.current;
    if (!pane) return;
    const ruler = pane.querySelector('.agenda-ruler');
    if (ruler)
      pane.scrollTop = (ruler.clientHeight * focusMinute) / (hours * 60);
  }, [loaded, first, view, focusMinute, hours]);
  useEffect(() => {
    if (selected === today) revealToday(scroll.current);
    else if (scroll.current) scroll.current.scrollLeft = 0;
  }, [selected, today, view, loaded]);

  const entries = days.flatMap((day) => day.items);
  const displayStatus = useBookingStatuses(
    entries.map((entry) => entry.booking),
    revision,
    delegated,
  );
  const current = entries.some((item) => item.id === active)
    ? rows?.find((row) => row.id === active)
    : undefined;
  const trigger = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    if (active && trigger.current?.isConnected) {
      const pane = scroll.current;
      if (!pane) return;
      const edge = trigger.current.getBoundingClientRect().right;
      const right = pane.getBoundingClientRect().left + pane.clientWidth;
      if (edge > right) pane.scrollLeft += edge - right;
    }
  }, [active]);
  const total = new Set(entries.map((item) => item.id)).size;
  const month = selected.slice(0, 7);
  const periodName = translate(view === 'week' ? 'uke' : 'måned');
  const title =
    view === 'month'
      ? displayDate(selected, { month: 'long', year: 'numeric' }, locale)
      : displayDate(first, { day: 'numeric', month: 'short' }, locale) +
        ' – ' +
        displayDate(
          addCalendarDays(first, 6),
          {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          },
          locale,
        );
  return (
    <section
      className="booking-agenda"
      aria-label={translate('Bookingoversikt')}
    >
      <header>
        <label>
          <span aria-live="polite">{title}</span>
          <ChevronDown size={19} />
          <input
            type="month"
            aria-label={translate('Velg måned i bookingoversikten')}
            value={month}
            onClick={(e) => e.currentTarget.showPicker?.()}
            onChange={(e) => {
              if (/^[1-9][0-9]{3}-[0-9]{2}$/.test(e.target.value)) {
                select(e.target.value + '-01');
              }
            }}
          />
        </label>
        <div
          className="agenda-switch"
          role="group"
          aria-label={translate('Vis periode')}
        >
          {(['week', 'month'] as const).map((mode) => (
            <button
              type="button"
              key={mode}
              aria-pressed={view === mode}
              onClick={() => setView(mode)}
            >
              {mode === 'week' ? translate('Uke') : translate('Måned')}
            </button>
          ))}
        </div>
        <button
          data-tone="neutral"
          type="button"
          aria-label={translate('Forrige') + ' ' + periodName}
          onClick={() => select(previous)}
        >
          <ChevronLeft size={18} />
        </button>
        <button
          data-tone="neutral"
          type="button"
          onClick={() => {
            if (selected === today) revealToday(scroll.current);
            else select(today);
          }}
        >
          {translate('I dag')}
        </button>
        <button
          data-tone="neutral"
          type="button"
          aria-label={translate('Neste') + ' ' + periodName}
          onClick={() => select(next)}
        >
          <ChevronRight size={18} />
        </button>
      </header>
      {failed ? (
        <p role="alert">
          {translate('Kunne ikke hente bookinger.')}{' '}
          <button data-tone="secondary" type="button" onClick={reload}>
            {translate('Prøv igjen')}
          </button>
        </p>
      ) : !rows ? (
        <p role="status">{translate('Henter bookinger …')}</p>
      ) : (
        <>
          <div className="agenda-layout">
            <div
              ref={scroll}
              className="agenda-scroll"
              role="region"
              aria-label={translate('Bookinger etter dato og klokkeslett')}
              tabIndex={0}
            >
              <div
                className="agenda-hours"
                style={
                  { '--days': count, '--hours': hours } as React.CSSProperties
                }
              >
                <span className="agenda-corner">{translate('Kl.')}</span>
                {days.map(({ date }) => (
                  <time
                    key={date}
                    className="agenda-day"
                    dateTime={date}
                    aria-current={date === today ? 'date' : undefined}
                  >
                    {displayDate(date, { weekday: 'short' }, locale).replace(
                      '.',
                      '',
                    )}
                    <strong>
                      {displayDate(
                        date,
                        { day: 'numeric', month: 'short' },
                        locale,
                      )}
                    </strong>
                  </time>
                ))}
                <div className="agenda-ruler">
                  {ticks.map((label) => (
                    <span key={label}>{label}</span>
                  ))}
                </div>
                {days.map(({ date, items }) => (
                  <div className="agenda-track" key={'track-' + date}>
                    {items.map((row) => (
                      <button
                        type="button"
                        className="agenda-bar"
                        key={row.id}
                        aria-label={
                          row.name +
                          ', ' +
                          calendarTime(row.timestamp, row.until, locale) +
                          ', ' +
                          translate(displayStatus(row.booking))
                        }
                        title={
                          row.name +
                          ' · ' +
                          row.interval +
                          ' · ' +
                          translate(displayStatus(row.booking))
                        }
                        aria-pressed={active === row.id}
                        onClick={(event) => {
                          trigger.current = event.currentTarget;
                          setActive(active === row.id ? undefined : row.id);
                        }}
                        style={
                          {
                            top: ((row.start / 60) * 100) / hours + '%',
                            height:
                              ((row.right - row.start) * 100) / (60 * hours) +
                              '%',
                            left: (100 * row.lane) / row.columns + '%',
                            width: 100 / row.columns + '%',
                            '--customer-color': row.color,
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
                          <Status value={displayStatus(row.booking)} />
                        </span>
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            </div>
            {current && (
              <BookingPanel
                key={current.id}
                displayStatus={displayStatus(current.booking)}
                booking={current.booking}
                travel={
                  <BookingTravel
                    booking={current.booking}
                    home={home}
                    visits={rows?.map((row) => row.booking) ?? []}
                  />
                }
                time={calendarTime(current.timestamp, current.until, locale)}
                {...actions}
                close={() => {
                  setActive(undefined);
                  trigger.current?.focus();
                }}
              />
            )}
          </div>
          <footer aria-live="polite">
            {total} {total === 1 ? 'booking' : translate('bookinger')}{' '}
            {translate('· Norsk tid')}
          </footer>
        </>
      )}
    </section>
  );
}
