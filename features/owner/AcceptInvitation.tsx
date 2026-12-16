import { useRef, useState } from 'react';
import { MailOpen } from 'lucide-react';
import { ApiError, errorMessage, post } from '@/lib/booking/client';
import styles from './BusinessMembers.module.css';

export function AcceptInvitation({ email }: { email: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function accept(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const code = String(new FormData(event.currentTarget).get('code')).trim();
    setBusy(true);
    setError('');
    try {
      await post('owner/invitations/accept', { code });
      window.location.replace('/portal');
    } catch (cause) {
      setBusy(false);
      setError(
        cause instanceof ApiError && cause.status === 429
          ? 'For mange forsøk. Prøv igjen om en time.'
          : cause instanceof ApiError && [400, 404].includes(cause.status)
            ? 'Koden er ugyldig, utløpt eller tilhører en annen e-postadresse.'
            : errorMessage(cause),
      );
    }
  }
  return (
    <>
      <button
        data-tone="secondary"
        onClick={() => {
          setError('');
          dialog.current?.showModal();
        }}
      >
        <MailOpen size={22} aria-hidden="true" />
        Bruk invitasjonskode
      </button>
      <dialog
        className="business-dialog"
        ref={dialog}
        aria-labelledby="accept-title"
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        <form onSubmit={accept} className={styles.accept}>
          <h2 id="accept-title">Godta invitasjon</h2>
          <p>
            Lim inn koden fra invitasjonen sendt til {email}. Koden er gyldig i
            sju dager.
          </p>
          <label>
            Invitasjonskode
            <input
              name="code"
              required
              autoComplete="one-time-code"
              spellCheck={false}
              disabled={busy}
            />
          </label>
          {error && <p role="alert">{error}</p>}
          <div className="business-dialog-actions">
            <button
              type="button"
              data-tone="neutral"
              disabled={busy}
              onClick={() => dialog.current?.close()}
            >
              Avbryt
            </button>
            <button data-tone="primary" disabled={busy}>
              {busy ? 'Godtar …' : 'Godta invitasjon'}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
