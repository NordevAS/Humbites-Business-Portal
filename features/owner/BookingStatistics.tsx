import { useEffect, useState } from 'react';
import { errorMessage } from '@/lib/booking/client';
import { loadStatistics, type bookingStatistics } from './booking-statistics';
import styles from './BookingStatistics.module.css';

export function BookingStatistics({ base }: { base: string }) {
  const [rows, setRows] = useState<ReturnType<typeof bookingStatistics>>();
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
  const total = rows[rows.length - 1].count;
  return (
    <section className="service-card">
      <h2>Godkjente bookinger</h2>
      <dl className={styles.list}>
        {rows.map(({ label, detail, count }) => (
          <div key={label}>
            <dt>
              {label}
              <small>{detail}</small>
            </dt>
            <dd>
              <span aria-hidden="true">
                <i
                  style={{ width: total ? (count / total) * 100 + '%' : '0%' }}
                />
              </span>
              {count.toLocaleString('nb-NO')}
            </dd>
          </div>
        ))}
      </dl>
      <small>Alle perioder inkluderer i dag og følger norsk tid.</small>
    </section>
  );
}
