import { useState, useSyncExternalStore } from 'react';
import { ApiError, errorMessage, post } from '@/lib/booking/client';
import {
  pendingInvitation,
  saveInvitation,
  watchInvitation,
} from './invitation-link';
import styles from './BusinessMembers.module.css';

export function AcceptInvitation({ email }: { email?: string }) {
  const code = useSyncExternalStore(
    watchInvitation,
    pendingInvitation,
    () => null,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!code) return null;
  if (!email)
    return (
      <p role="status" className="partner-message">
        Du har fått en invitasjon. Bruk e-postadressen som mottok lenken for å
        fortsette.
      </p>
    );

  async function accept() {
    if (busy || !code) return;
    setBusy(true);
    setError('');
    try {
      await post('owner/invitations/accept', { code });
      saveInvitation(null);
      window.location.replace('/portal');
    } catch (cause) {
      setBusy(false);
      setError(
        cause instanceof ApiError && cause.status === 429
          ? 'For mange forsøk. Prøv igjen om en time.'
          : cause instanceof ApiError && [400, 404].includes(cause.status)
            ? 'Lenken er utløpt, brukt eller ugyldig. Sjekk at du er logget inn med e-postadressen som mottok invitasjonen.'
            : errorMessage(cause),
      );
    }
  }
  return (
    <section className={styles.accept} aria-labelledby="accept-title">
      <h2 id="accept-title">Invitasjon til en bedrift</h2>
      <p>
        Du er logget inn som <strong>{email}</strong>. Godta invitasjonen for å
        få tilgang til bedriften.
      </p>
      {error && <p role="alert">{error}</p>}
      <div className="business-dialog-actions">
        <button
          type="button"
          data-tone="neutral"
          disabled={busy}
          onClick={() => saveInvitation(null)}
        >
          Lukk
        </button>
        <button
          type="button"
          data-tone="primary"
          disabled={busy}
          onClick={accept}
        >
          {busy ? 'Godtar …' : 'Godta invitasjon'}
        </button>
      </div>
    </section>
  );
}
