import { useEffect, useState, useSyncExternalStore } from 'react';
import { ApiError, errorMessage, post } from '@/lib/booking/client';
import {
  pendingInvitation,
  saveInvitation,
  watchInvitation,
} from './invitation-link';
import styles from './BusinessMembers.module.css';

type Account = { email: string; switchAccount: () => void };
export function AcceptInvitation(props: Account | { email?: undefined }) {
  const code = useSyncExternalStore(
    watchInvitation,
    pendingInvitation,
    () => null,
  );
  if (!code) return null;
  if (props.email === undefined)
    return (
      <p role="status" className="partner-message">
        Du har fått en invitasjon. Bruk e-postadressen som mottok lenken for å
        fortsette.
      </p>
    );

  return (
    <InvitationForAccount key={props.email + code} {...props} code={code} />
  );
}

function InvitationForAccount({
  email,
  switchAccount,
  code,
}: Account & { code: string }) {
  const [matches, setMatches] = useState<boolean>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function fail(cause: unknown) {
    setMatches(undefined);
    setError(
      cause instanceof ApiError && cause.status === 429
        ? 'For mange forsøk. Prøv igjen om en time.'
        : cause instanceof ApiError && [400, 404].includes(cause.status)
          ? 'Invitasjonen er utløpt, brukt eller ikke lenger gyldig.'
          : errorMessage(cause),
    );
  }

  useEffect(() => {
    let current = true;
    post<{ matches: boolean }>('owner/invitations/check', { code })
      .then((result) => {
        if (current) setMatches(result.matches === true);
      })
      .catch((cause) => {
        if (current) fail(cause);
      });
    return () => {
      current = false;
    };
  }, [code]);

  async function accept() {
    if (busy || !matches) return;
    setBusy(true);
    try {
      await post('owner/invitations/accept', { code });
      saveInvitation(null);
      window.location.replace('/portal');
    } catch (cause) {
      setBusy(false);
      fail(cause);
    }
  }
  return (
    <section className={styles.accept} aria-labelledby="accept-title">
      <h2 id="accept-title">Invitasjon til en bedrift</h2>
      {matches === undefined && !error && (
        <p role="status">Sjekker invitasjonen …</p>
      )}
      {matches === false && (
        <p role="alert">
          Du er logget inn som <strong>{email}</strong>. Invitasjonen er sendt
          til en annen e-postadresse. Bytt til kontoen som mottok lenken.
        </p>
      )}
      {matches && (
        <p>
          Du er logget inn som <strong>{email}</strong>. Godta invitasjonen for
          å få tilgang til bedriften.
        </p>
      )}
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
        {matches === false && (
          <button type="button" data-tone="primary" onClick={switchAccount}>
            Bytt konto
          </button>
        )}
        {matches && (
          <button
            type="button"
            data-tone="primary"
            disabled={busy}
            onClick={accept}
          >
            {busy ? 'Godtar …' : 'Godta invitasjon'}
          </button>
        )}
      </div>
    </section>
  );
}
