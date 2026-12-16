import { usePortalLanguage } from '@/features/owner/i18n/Language';
import Link from '@/components/AppLink';

const messages: Record<string, string> = {
  expired: 'Innloggingen utløp. Prøv igjen.',
  cancelled: 'Innloggingen ble avbrutt.',
  unavailable: 'Denne innloggingen er ikke tilgjengelig nå. Prøv med e-post.',
  existing:
    'Du har allerede en konto. Bruk den opprinnelige innloggingsmetoden.',
  unlinked:
    'Kontoene ble ikke koblet. Start på nytt eller logg inn med passord.',
  failed: 'Kunne ikke bekrefte innloggingen. Prøv igjen.',
};

export function SocialLogin({
  appleEnabled,
  status,
  busy,
}: {
  appleEnabled: boolean;
  status: string | null;
  busy: boolean;
}) {
  const { translate } = usePortalLanguage();
  return (
    <>
      {status && (
        <p role="alert" className="partner-message">
          {translate(
            Object.hasOwn(messages, status)
              ? messages[status]
              : messages.failed,
          )}
        </p>
      )}
      <div className="partner-providers">
        {(appleEnabled ? ['google', 'apple'] : ['google']).map((provider) => (
          <form
            key={provider}
            method="post"
            action={'/api/booking/owner/social/' + provider + '/start'}
          >
            <button data-tone="secondary" disabled={busy} className="button">
              <svg
                width="19"
                height="19"
                viewBox="0 0 24 24"
                aria-hidden="true"
                fill="currentColor"
              >
                {provider === 'google' ? (
                  <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v.01A6.64 6.64 0 0 1 12 18.62a6.62 6.62 0 1 1 0-13.24c1.62 0 3.07.56 4.21 1.65l3.15-3.15A10.57 10.57 0 0 0 12 1a11 11 0 1 0 0 22c6.36 0 10.56-4.47 10.56-10.75Z" />
                ) : (
                  <path d="M17.05 12.54c.03 3.27 2.87 4.36 2.9 4.37-.03.08-.46 1.57-1.51 3.11-.91 1.33-1.86 2.65-3.35 2.68-1.46.03-1.94-.86-3.61-.86-1.68 0-2.2.83-3.59.89-1.44.05-2.54-1.44-3.46-2.76-1.88-2.71-3.31-7.66-1.39-11a5.39 5.39 0 0 1 4.56-2.76c1.43-.03 2.78.95 3.62.95.83 0 2.4-1.18 4.05-1.01.69.03 2.63.28 3.88 2.1-.1.06-2.32 1.35-2.3 4.29ZM14.4 4.4c.77-.93 1.29-2.22 1.15-3.51-1.11.04-2.46.74-3.26 1.67-.71.82-1.34 2.14-1.17 3.4 1.24.1 2.51-.63 3.28-1.56Z" />
                )}
              </svg>
              {translate('Fortsett med')}{' '}
              {provider === 'google' ? 'Google' : 'Apple'}
            </button>
          </form>
        ))}
      </div>
      <div className="partner-divider">{translate('eller')}</div>
    </>
  );
}

export function ConfirmLink({ provider }: { provider: 'google' | 'apple' }) {
  const { translate } = usePortalLanguage();
  return (
    <>
      <h1>
        {translate('Koble til')} {provider === 'google' ? 'Google' : 'Apple'}
      </h1>
      <p className="partner-message">
        {translate(
          'Du har allerede en Humbites-konto med denne e-postadressen. Bekreft med Humbites-passordet ditt.',
        )}
      </p>
      <form
        method="post"
        action={'/api/booking/owner/social/' + provider + '/link'}
      >
        <label className="field">
          <span>{translate('Humbites-passord')}</span>
          <input
            required
            type="password"
            name="password"
            autoComplete="current-password"
          />
        </label>
        <button data-tone="primary" className="button">
          {translate('Koble konto og logg inn')}
        </button>
      </form>
      <p className="partner-switch">
        <Link href="/login">{translate('Avbryt')}</Link>
      </p>
    </>
  );
}
