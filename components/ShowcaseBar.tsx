'use client';
import { usePortalLanguage } from '@/features/owner/i18n/Language';
import { useConfirmation } from '@/components/ConfirmationProvider';
import { useState } from 'react';
import { usePathname } from 'next/navigation';
import { useBooking } from './BookingProvider';
import { post, errorMessage } from '@/lib/booking/client';

export function ShowcaseBar() {
  const { translate } = usePortalLanguage();
  const { showcase } = useBooking();
  const pathname = usePathname();
  const confirm = useConfirmation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!showcase || /^\/(login|register|portal)(?:\/|$)/.test(pathname))
    return null;
  async function reset() {
    if (
      busy ||
      !(await confirm({
        title: 'Starte demoen på nytt?',
        message:
          'Dine demoforespørsler, bilder og endringer slettes. Andre besøkendes demo påvirkes ikke.',
        confirmLabel: 'Ja, nullstill min demo',
      }))
    )
      return;
    setBusy(true);
    setError('');
    try {
      await post('demo/reset', {});
      try {
        localStorage.removeItem('humbites-favorites-v1');
      } catch {}
      window.location.assign('/');
    } catch (cause) {
      setError(errorMessage(cause));
      setBusy(false);
    }
  }
  return (
    <aside className="showcase-bar" aria-label={translate('Demonstrasjon')}>
      <div>
        <strong>{translate('Bedriftsdashboard · Demo')}</strong>
        <span>
          {translate(
            'Ditt eget demoområde · ingen ekte bestillinger, betalinger eller e-post.',
          )}
        </span>
      </div>
      <nav aria-label={translate('Demoverktøy')}>
        <button disabled={busy} onClick={() => void reset()}>
          {busy ? translate('Nullstiller …') : translate('Start på nytt')}
        </button>
      </nav>
      {error && <p role="alert">{translate(error)}</p>}
    </aside>
  );
}
