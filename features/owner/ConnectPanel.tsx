import { useEffect, useState } from 'react';
import { api, post, ApiError } from '@/lib/booking/client';
import { usePortalLanguage } from './i18n/Language';
import styles from './ConnectPanel.module.css';

const states = {
  inactive: 'Betalinger ikke aktivert',
  pending: 'Venter på verifisering',
  active: 'Betalinger aktivert',
  action: 'Krever handling',
  error: 'Kunne ikke hente betalingsstatus.',
};
type Result = { status: keyof typeof states; url?: string };

export function ConnectPanel({ business }: { business: string }) {
  const { translate: t } = usePortalLanguage();
  const path = 'owner/businesses/' + business + '/connect';
  const [state, setState] = useState<Result['status']>();
  const [busy, setBusy] = useState(false);
  const [revision, refresh] = useState(0);
  useEffect(() => {
    let current = true;
    api<Result>(path)
      .then((result) => {
        if (current) setState(result.status);
      })
      .catch((error) => {
        if (current)
          setState(
            error instanceof ApiError && error.status === 404
              ? undefined
              : 'error',
          );
      })
      .finally(() => {
        if (current) setBusy(false);
      });
    return () => {
      current = false;
    };
  }, [path, revision]);
  if (!state) return null;
  const activate = state === 'inactive' || state === 'action';
  async function start() {
    setBusy(true);
    if (!activate) {
      refresh((n) => n + 1);
      return;
    }
    try {
      const result = await post<Result>(path, {});
      if (result.url) {
        const url = new URL(result.url);
        if (url.origin !== 'https://connect.stripe.com') throw new Error();
        window.location.assign(url.href);
      } else setState(result.status);
    } catch {
      setState('error');
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className={styles.panel} aria-label={t('Betalinger')}>
      <div role="status">
        <strong>{t(states[state])}</strong>
        <p>{t('Stripe i testmodus · Gjelder alle matvognene i bedriften.')}</p>
      </div>
      <button
        type="button"
        disabled={busy}
        onClick={start}
        className={activate ? 'button button-primary' : 'edit-business'}
      >
        {busy
          ? t('Vent litt …')
          : activate
            ? t('Aktiver betalinger')
            : t('Oppdater status')}
      </button>
    </section>
  );
}
