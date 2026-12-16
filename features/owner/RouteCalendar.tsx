'use client';
import { usePortalLanguage } from '@/features/owner/i18n/Language';

import { useRef, useState } from 'react';
import { CalendarDays, Check } from 'lucide-react';
import { DayPicker } from 'react-day-picker';
import { nb, enGB } from 'react-day-picker/locale';
import { differenceInCalendarDays, format, parseISO } from 'date-fns';
import { osloTime } from '@/lib/showcase/schedule';
import type { RouteStop } from '@/lib/booking/types';
import { pickPeriod } from './route-period';
import styles from './RouteCalendar.module.css';

type Props = {
  from: string;
  to: string;
  stops: RouteStop[];
  onChange: (from: string, to: string) => void;
};

const key = (date: Date) => format(date, 'yyyy-MM-dd');

export function RouteCalendar({ from, to, stops, onChange }: Props) {
  const { translate, language } = usePortalLanguage();
  const today = parseISO(osloTime(new Date()).date);
  const [month, setMonth] = useState(() => (from ? parseISO(from) : today));
  const [field, setField] = useState<'from' | 'to'>('from');
  const [open, setOpen] = useState(true);
  const [warning, setWarning] = useState('');
  const first = useRef<HTMLButtonElement>(null);
  const days =
    from && to ? differenceInCalendarDays(parseISO(to), parseISO(from)) + 1 : 0;
  const fullDays = stops.filter((stop) => !stop.fromTime);
  const visible = stops.filter(
    (stop) =>
      stop.from.slice(0, 7) <= key(month).slice(0, 7) &&
      key(month).slice(0, 7) <= stop.to.slice(0, 7),
  );

  function select(date: Date) {
    const period = pickPeriod({ from, to }, field, key(date), fullDays);
    if (!period) {
      setWarning(
        'Perioden går over et annet stopp. Velg en tidligere sluttdato eller en ny startdato.',
      );
      return;
    }
    setWarning('');
    onChange(period.from, period.to);
    setField(period.to ? 'from' : 'to');
  }

  return (
    <section
      className={styles.period}
      aria-label={translate('Periode for rutestopp')}
    >
      <div className={styles.fields}>
        {(['from', 'to'] as const).map((side) => {
          const value = side === 'from' ? from : to;
          return (
            <button
              type="button"
              key={side}
              ref={side === 'from' ? first : undefined}
              aria-expanded={open}
              data-active={open && field === side}
              disabled={side === 'to' && !from}
              onClick={() => {
                setWarning('');
                setOpen(true);
                setField(side);
                if (value || from) setMonth(parseISO(value || from));
              }}
            >
              <span>
                <CalendarDays size={15} />
                {side === 'from'
                  ? translate('Fra og med')
                  : translate('Til og med')}
              </span>
              <strong>
                {value
                  ? format(
                      parseISO(value),
                      language === 'en' ? 'EEE d MMM yyyy' : 'EEE d. MMM yyyy',
                      { locale: language === 'en' ? enGB : nb },
                    )
                  : translate('Velg dato')}
              </strong>
            </button>
          );
        })}
      </div>
      {open && (
        <div className={styles.panel}>
          <DayPicker
            mode="range"
            locale={language === 'en' ? enGB : nb}
            weekStartsOn={1}
            navLayout="around"
            today={today}
            month={month}
            onMonthChange={setMonth}
            selected={
              from
                ? { from: parseISO(from), to: to ? parseISO(to) : undefined }
                : undefined
            }
            disabled={fullDays.map((stop) => ({
              from: parseISO(stop.from),
              to: parseISO(stop.to),
            }))}
            onSelect={(_, day) => select(day)}
            labels={{
              labelNext: () => translate('Neste måned'),
              labelPrevious: () => translate('Forrige måned'),
            }}
          />
          {visible.length > 0 && (
            <div className={styles.reserved}>
              {visible.map((stop) => (
                <span key={stop.from + (stop.fromTime ?? '')}>
                  {stop.city} · {format(parseISO(stop.from), 'dd.MM')}{' '}
                  {stop.fromTime}–{format(parseISO(stop.to), 'dd.MM')}{' '}
                  {stop.toTime}
                </span>
              ))}
            </div>
          )}
          <div className={styles.bottom}>
            <span role="status">
              {days
                ? days === 1
                  ? translate('1 dag')
                  : days + ' ' + translate('dager')
                : from
                  ? translate('Velg siste dag')
                  : translate('Velg første dag')}
            </span>
            <button
              data-tone="primary"
              type="button"
              disabled={!days}
              onClick={() => {
                setOpen(false);
                first.current?.focus();
              }}
            >
              {translate('Ferdig')} <Check size={17} />
            </button>
          </div>
          {warning && <p role="alert">{translate(warning)}</p>}
        </div>
      )}
    </section>
  );
}
