import {
  AreaChart,
  Area,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
  ResponsiveContainer,
} from 'recharts';
import { formatNok } from '@/domain';

import { useMemo, useEffect, useState } from 'react';
import { errorMessage } from '@/lib/booking/client';
import {
  loadStatistics,
  bookingStatistics,
  estimateProfit,
  periods,
} from './booking-statistics';
import styles from './BookingStatistics.module.css';

export function BookingStatistics({ base }: { base: string }) {
  const [rows, setRows] =
    useState<Awaited<ReturnType<typeof loadStatistics>>>();
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    loadStatistics(base, signal).then(
      (result) => {
        if (!signal.aborted) setRows(result);
      },
      (reason) => {
        if (!signal.aborted) setError(errorMessage(reason));
      },
    );
    return () => controller.abort();
  }, [base, attempt]);

  if (error)
    return (
      <div role="alert">
        {error}{' '}
        <button
          className="button"
          onClick={() => {
            setError('');
            setAttempt((n) => n + 1);
          }}
        >
          Prøv igjen
        </button>
      </div>
    );
  if (!rows) return <p role="status">Henter statistikk …</p>;
  return <Dashboard entries={rows} />;
}

function Dashboard({
  entries,
}: {
  entries: Awaited<ReturnType<typeof loadStatistics>>;
}) {
  const [days, setDays] = useState(30);
  const [cost, setCost] = useState('');
  const stats = useMemo(
    () => bookingStatistics(entries, days),
    [entries, days],
  );
  const { amount, completed, guests, counts, trend, dishes } = stats;
  const profit = estimateProfit(amount, cost);
  const parts = [
    ['Godkjent', counts.ACCEPTED, '#46755e'],
    ['Venter på svar', counts.PENDING, '#e4ac46'],
    ['Kansellert', counts.CANCELLED, '#d56d50'],
    ['Avslått', counts.DECLINED, '#8876b6'],
  ] as const;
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
      <div className={styles.filters} role="group" aria-label="Periode">
        {periods.map((p) => (
          <button
            key={p.days}
            aria-pressed={days === p.days}
            onClick={() => {
              setDays(p.days);
              setCost('');
            }}
          >
            {p.label}
          </button>
        ))}
      </div>
      <small>
        {days === 0
          ? 'Hele historikken'
          : days === 1
            ? 'I dag'
            : 'Siste ' + days + ' dager, inkludert i dag'}{' '}
        · Norsk tid
      </small>
      <div className={styles.metrics}>
        {[
          ['Bookingverdi', formatNok(amount)],
          ['Gjennomført', completed],
          ['Gjester', guests],
          [
            'Snitt per oppdrag',
            completed ? formatNok(Math.round(amount / completed)) : '–',
          ],
        ].map(([label, value]) => (
          <div key={label}>
            <span>{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </div>
      <small>
        Gjennomførte oppdrag er godkjente bookinger med planlagt sluttid i
        perioden som har passert. Beløpene er basert på tilbud, ikke bekreftede
        betalinger.
      </small>
      <div className={styles.grid}>
        <section>
          <h2>Bookingverdi i kroner</h2>
          {completed ? (
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={trend} margin={{ right: 18, top: 12 }}>
                <CartesianGrid vertical={false} stroke="#e5ede8" />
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
                    n.toLocaleString('nb-NO', { notation: 'compact' })
                  }
                />
                <Tooltip
                  formatter={(v) => formatNok(Math.round(Number(v) * 100))}
                />
                <Area
                  type="monotone"
                  dataKey="value"
                  name="Bookingverdi"
                  stroke="#46755e"
                  fill="#e5ede8"
                  strokeWidth={2.5}
                  dot={trend.length === 1}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <p>Ingen gjennomførte oppdrag i perioden.</p>
          )}
        </section>
        <section>
          <h2>Estimert fortjeneste</h2>
          <label>
            Samlede kostnader (kr)
            <input
              inputMode="decimal"
              placeholder="Oppgi beløp"
              value={cost}
              onChange={(e) => setCost(e.target.value)}
            />
          </label>
          <strong aria-live="polite">
            {profit === null
              ? '–'
              : (profit < 0 ? '−' : '') + formatNok(Math.abs(profit))}
          </strong>
          <small>
            {cost && profit === null
              ? 'Skriv et positivt beløp eller 0 med maks to desimaler.'
              : 'Bookingverdi minus kostnadene du oppgir. Beløpet lagres ikke og nullstilles ved periodebytte.'}
          </small>
        </section>
        <section>
          <h2>Forespørsler</h2>
          <small>Dagens status for forespørsler opprettet i perioden.</small>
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
                  {label}
                  <b>{count}</b>
                </div>
              ))}
            </div>
          </div>
        </section>
        <section>
          <h2>Mest populære retter</h2>
          <small>Antall gjennomførte oppdrag der retten ble valgt.</small>
          {!dishes.length && <p>Ingen registrerte retter i perioden.</p>}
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
