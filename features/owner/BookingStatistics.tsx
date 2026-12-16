import { usePortalLanguage } from '@/features/owner/i18n/Language';
import {
  AreaChart,
  Area,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
  ResponsiveContainer,
} from 'recharts';
import { inboxTabs, inboxLabel, type InboxTab } from '@/lib/booking/inbox';
import { formatNok } from '@/domain';

import { useMemo, useEffect, useState } from 'react';
import { errorMessage } from '@/lib/booking/client';
import {
  loadStatistics,
  bookingStatistics,
  periods,
} from './booking-statistics';
import { statusColors } from './BookingPresentation';
import styles from './BookingStatistics.module.css';

export function BookingStatistics({
  base,
  delegated,
  revision,
}: {
  base: string;
  delegated: boolean;
  revision: number;
}) {
  const { translate } = usePortalLanguage();
  const [rows, setRows] =
    useState<Awaited<ReturnType<typeof loadStatistics>>>();
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    loadStatistics(base, signal, delegated).then(
      (result) => {
        if (!signal.aborted) {
          setError('');
          setRows(result);
        }
      },
      (reason) => {
        if (!signal.aborted) setError(errorMessage(reason));
      },
    );
    return () => controller.abort();
  }, [base, attempt, revision, delegated]);

  if (error)
    return (
      <div role="alert">
        {translate(error)}{' '}
        <button
          className="button"
          onClick={() => {
            setError('');
            setAttempt((n) => n + 1);
          }}
        >
          {translate('Prøv igjen')}
        </button>
      </div>
    );
  if (!rows) return <p role="status">{translate('Henter statistikk …')}</p>;
  return <Dashboard entries={rows} />;
}

function Dashboard({
  entries,
}: {
  entries: Awaited<ReturnType<typeof loadStatistics>>;
}) {
  const { translate, locale } = usePortalLanguage();
  const [days, setDays] = useState(0);

  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const next = entries.reduce((earliest, entry) => {
      const end = Date.parse(entry.endsAt);
      return entry.status === 'ACCEPTED' && end > now
        ? Math.min(earliest, end)
        : earliest;
    }, Infinity);
    const timer = setTimeout(
      () => setNow(Date.now()),
      Math.min(60000, Math.max(0, next - Date.now()) + 1),
    );
    return () => clearTimeout(timer);
  }, [entries, now]);
  const stats = useMemo(
    () => bookingStatistics(entries, days, new Date(now)),
    [entries, days, now],
  );
  const { paidMinor, completed, guests, counts, trend, dishes } = stats;

  const parts = (Object.keys(inboxTabs) as InboxTab[])
    .filter((key) => key !== 'Avlyst' || counts[key] > 0)
    .map((key) => [inboxLabel(key), counts[key], statusColors[key]] as const);
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  let offset = 0;
  const gradient = total
    ? parts
        .map(([, count, color]) => {
          const start = offset;
          offset += (100 * count) / total;
          return color + ' ' + start + '% ' + offset + '%';
        })
        .join(',')
    : '';
  return (
    <div className={styles.dashboard}>
      <section className={styles.earnings}>
        <div className={styles.header}>
          <div>
            <h2>{translate('Estimert fortjeneste')}</h2>
            <strong>
              {paidMinor === null ? '–' : formatNok(paidMinor, locale)}
            </strong>
          </div>
          <div
            className={styles.filters}
            role="group"
            aria-label={translate('Periode')}
          >
            {periods.map((p) => (
              <button
                key={p.days}
                aria-pressed={days === p.days}
                onClick={() => {
                  setDays(p.days);
                }}
              >
                {translate(p.label)}
              </button>
            ))}
          </div>
        </div>
        <small>
          {translate('Utbetalt til bedriften for fullførte oppdrag ·')}{' '}
          {days === 0
            ? translate('Hele historikken')
            : days === 1
              ? translate('I dag')
              : translate('Siste') +
                ' ' +
                days +
                ' ' +
                translate('dager, inkludert i dag')}{' '}
          {translate('· Norsk tid')}
        </small>

        {stats.partialHistory && (
          <p>
            {translate(
              'Historikk mangler for enkelte oppdrag. Summen og grafen viser kun registrerte utbetalinger.',
            )}
          </p>
        )}
        {paidMinor === null ? (
          <p>
            {translate(
              'Utbetalingshistorikk er ikke tilgjengelig for denne trucken.',
            )}
          </p>
        ) : paidMinor === 0 ? (
          <p>{translate('Ingen registrerte utbetalinger i perioden.')}</p>
        ) : (
          <ResponsiveContainer width="100%" height={275}>
            <AreaChart data={trend} margin={{ right: 18, top: 12 }}>
              <defs>
                <linearGradient id="payoutShade" x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="0%"
                    stopColor="var(--owner-primary)"
                    stopOpacity={0.24}
                  />
                  <stop
                    offset="100%"
                    stopColor="var(--owner-primary)"
                    stopOpacity={0}
                  />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="var(--owner-highlight)" />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                fontSize={12}
                minTickGap={18}
              />
              <YAxis
                width={55}
                tickLine={false}
                axisLine={false}
                fontSize={12}
                tickFormatter={(n) =>
                  n.toLocaleString(locale, { notation: 'compact' })
                }
              />
              <Tooltip
                cursor={{ stroke: 'var(--owner-highlight)', strokeWidth: 24 }}
                formatter={(v) =>
                  formatNok(Math.round(Number(v) * 100), locale)
                }
              />
              <Area
                type="linear"
                dataKey="value"
                name={translate('Utbetalt')}
                stroke="var(--owner-primary)"
                fill="url(#payoutShade)"
                strokeWidth={2.5}
                dot={trend.length === 1}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </section>
      <div className={styles.metrics}>
        {[
          ['Venter på betaling', counts['Venter på betaling']],
          ['Kommende', stats.upcoming],
          ['Fullført', completed],
          ['Gjester', guests],
        ].map(([label, value]) => (
          <div key={label}>
            <span>{translate(String(label))}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </div>
      <small>
        {translate(
          '«Venter på betaling» og «Kommende» gjelder forespørsler opprettet i perioden. Kommende oppdrag er betalt. Fullførte oppdrag og gjester telles etter oppdragets sluttidspunkt.',
        )}
      </small>
      <div className={styles.grid}>
        <section>
          <h2>
            {translate('Forespørsler (')}
            {total})
          </h2>
          <small>
            {translate('Dagens status for forespørsler opprettet i perioden.')}
          </small>
          <div className={styles.status}>
            <div
              className={styles.ring}
              style={{
                background: total
                  ? 'conic-gradient(' + gradient + ')'
                  : 'var(--owner-highlight)',
              }}
            >
              <b>{total}</b>
            </div>
            <div>
              {parts.map(([label, count, color]) => (
                <div className={styles.row} key={label}>
                  <i style={{ background: color }} />
                  {translate(String(label))}
                  <b>{count}</b>
                </div>
              ))}
            </div>
          </div>
        </section>
        <section>
          <h2>{translate('Mest populære retter')}</h2>
          {completed > 0 && (
            <p>
              {Math.round(guests / completed)}{' '}
              {translate('gjester per oppdrag i snitt')}
            </p>
          )}
          <small>
            {translate('Antall gjennomførte oppdrag der retten ble valgt.')}
          </small>
          {!dishes.length && (
            <p>{translate('Ingen registrerte retter i perioden.')}</p>
          )}
          {dishes.map(({ name, count }, index) => (
            <div key={index}>
              <div className={styles.row}>
                {name}
                <b>{count}</b>
              </div>
              <div
                className={styles.bar}
                style={{ width: (count / dishes[0].count) * 100 + '%' }}
              />
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}
