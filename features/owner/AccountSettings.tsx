'use client';
import {
  LanguagePicker,
  usePortalLanguage,
} from '@/features/owner/i18n/Language';

import Link from '@/components/AppLink';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import {
  CircleUserRound,
  ArrowLeft,
  Camera,
  Check,
  Mail,
  UserRound,
  Link2,
} from 'lucide-react';
import { api, post, errorMessage } from '@/lib/booking/client';
import { useConfirmation } from '@/components/ConfirmationProvider';
import { useOwnerSession } from './OwnerSession';
import './account-settings.css';

type Profile = {
  firstName: string;
  lastName: string;
  email: string;
  image: string | null;
  providers: string[];
  hasPassword: boolean;
};

async function preparePhoto(file: File) {
  if (
    !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
    file.size > 5242880
  )
    throw new Error('Velg et JPG-, PNG- eller WebP-bilde på maks 5 MB.');
  const bitmap = await createImageBitmap(file);
  try {
    const size = Math.min(bitmap.width, bitmap.height);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 192;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Kunne ikke behandle bildet.');
    context.fillStyle = 'white';
    context.fillRect(0, 0, 192, 192);
    context.drawImage(
      bitmap,
      (bitmap.width - size) / 2,
      (bitmap.height - size) / 2,
      size,
      size,
      0,
      0,
      192,
      192,
    );
    return canvas.toDataURL('image/jpeg', 0.82);
  } finally {
    bitmap.close();
  }
}

const load = () =>
  api<{ data: Profile }>('owner/profile').then((result) => result.data);

export function AccountAvatar() {
  const [image, setImage] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    load()
      .then((profile) => {
        if (active) setImage(profile.image);
      })
      .catch(() => {
        /* Keep the generic icon if the profile cannot load. */
      });
    return () => {
      active = false;
    };
  }, []);
  return image ? (
    <span
      aria-hidden="true"
      className="account-badge"
      style={{ backgroundImage: 'url(' + image + ')' }}
    />
  ) : (
    <CircleUserRound size={18} />
  );
}

export function AccountSettings({ appleEnabled }: { appleEnabled: boolean }) {
  const { translate } = usePortalLanguage();
  const { setUser } = useOwnerSession();
  const router = useRouter();
  const confirm = useConfirmation();
  const params = useSearchParams();
  const social = params.get('social');
  const file = useRef<HTMLInputElement>(null);
  const [saved, setSaved] = useState<Profile | null>(null);
  const [draft, setDraft] = useState<Profile | null>(null);
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [section, setSection] = useState('links');
  useEffect(() => {
    let active = true;
    load()
      .then((data) => {
        if (active) {
          setSaved(data);
          setDraft(data);
        }
      })
      .catch((e) => {
        if (active) setError(errorMessage(e));
      });
    return () => {
      active = false;
    };
  }, []);
  async function run(area: string, task: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setSection(area);
    setNotice('');
    setError('');
    try {
      await task();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  function feedback(area: string) {
    if (area !== section) return null;
    if (error) return <p role="alert">{translate(error)}</p>;
    if (notice) return <p role="status">{translate(notice)}</p>;
    return null;
  }
  const dirty =
    draft &&
    saved &&
    (draft.firstName !== saved.firstName ||
      draft.lastName !== saved.lastName ||
      draft.image !== saved.image);
  return (
    <main id="main" className="owner-portal account-page">
      <LanguagePicker />
      <Link
        className="account-back"
        href="/portal"
        onClick={(event) => {
          if (busy) {
            event.preventDefault();
            return;
          }
          if (dirty || sent) {
            event.preventDefault();
            void confirm({
              title: translate('Forlate Min konto?'),
              message: translate('Endringer som ikke er lagret, vil gå tapt.'),
              tone: 'warning',
              confirmLabel: translate('Gå videre'),
            }).then((ok) => {
              if (ok) router.push('/portal');
            });
          }
        }}
      >
        <ArrowLeft size={18} /> {translate('Til bedriftsoversikten')}
      </Link>
      <h1>{translate('Min konto')}</h1>
      <p>
        {translate(
          'Innstillingene gjelder din personlige Humbites-konto på tvers av alle bedrifter.',
        )}
      </p>
      {!draft || !saved ? (
        error ? (
          <p role="alert">{translate(error)}</p>
        ) : (
          <p role="status">{translate('Henter profil …')}</p>
        )
      ) : (
        <>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void run('profile', async () => {
                await api('owner/profile', {
                  method: 'PATCH',
                  body: JSON.stringify({
                    firstName: draft.firstName,
                    lastName: draft.lastName,
                    ...(saved.image !== draft.image
                      ? { image: draft.image }
                      : {}),
                  }),
                });
                const data = await load();
                setDraft(data);
                setSaved(data);
                setUser(
                  (user) =>
                    user && {
                      ...user,
                      firstName: data.firstName,
                      email: data.email,
                    },
                );
                setNotice('Profilen er lagret.');
              });
            }}
          >
            <h2>
              <UserRound /> {translate('Profil')}
            </h2>
            <fieldset disabled={busy}>
              <div className="account-photo">
                <div
                  className="account-avatar"
                  style={
                    draft.image
                      ? { backgroundImage: 'url(' + draft.image + ')' }
                      : undefined
                  }
                >
                  {!draft.image &&
                    (
                      (draft.firstName?.[0] || '') +
                        (draft.lastName?.[0] || '') || saved.email[0]
                    ).toUpperCase()}
                </div>
                <div>
                  <input
                    hidden
                    ref={file}
                    aria-label={translate('Velg profilbilde')}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => {
                      const selected = e.target.files?.[0];
                      e.target.value = '';
                      if (selected)
                        void run('profile', async () => {
                          try {
                            setDraft({
                              ...draft,
                              image: await preparePhoto(selected),
                            });
                          } catch (e) {
                            setError(
                              e instanceof Error && !(e instanceof DOMException)
                                ? e.message
                                : 'Kunne ikke lese bildet. Velg et annet bilde.',
                            );
                          }
                        });
                    }}
                  />
                  <div className="account-buttons">
                    <button
                      data-tone="secondary"
                      type="button"
                      onClick={() => file.current?.click()}
                    >
                      <Camera size={17} />{' '}
                      {draft.image
                        ? translate('Bytt bilde')
                        : translate('Last opp bilde')}
                    </button>
                    {draft.image && (
                      <button
                        data-tone="danger"
                        type="button"
                        onClick={() => setDraft({ ...draft, image: null })}
                      >
                        {translate('Fjern bilde')}
                      </button>
                    )}
                  </div>
                  <small>{translate('JPG, PNG eller WebP · maks 5 MB')}</small>
                </div>
              </div>
              <div className="account-fields">
                <label>
                  {translate('Fornavn')}
                  <input
                    required
                    maxLength={75}
                    autoComplete="given-name"
                    value={draft.firstName ?? ''}
                    onChange={(e) =>
                      setDraft({ ...draft, firstName: e.target.value })
                    }
                  />
                </label>
                <label>
                  {translate('Etternavn')}
                  <input
                    maxLength={75}
                    autoComplete="family-name"
                    value={draft.lastName ?? ''}
                    onChange={(e) =>
                      setDraft({ ...draft, lastName: e.target.value })
                    }
                  />
                </label>
              </div>
              <button
                data-tone="primary"
                className="account-primary"
                disabled={!dirty || !draft.firstName?.trim()}
              >
                {translate('Lagre profil')}
              </button>
            </fieldset>
            {feedback('profile')}
          </form>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const values = new FormData(e.currentTarget);
              void run('email', async () => {
                if (!sent) {
                  await post('owner/profile/email', { email });
                  setSent(true);
                } else {
                  await post('owner/profile/email/confirm', {
                    email,
                    currentCode: values.get('currentCode'),
                    newCode: values.get('newCode'),
                  });
                  const updated = email.trim().toLowerCase();
                  setSaved({ ...saved, email: updated });
                  setDraft({ ...draft, email: updated });
                  setUser((user) => user && { ...user, email: updated });
                  setEmail('');
                  setSent(false);
                  setNotice('E-postadressen er endret.');
                }
              });
            }}
          >
            <h2>
              <Mail /> {translate('E-post')}
            </h2>
            <p>
              {translate('Du logger inn med')} <strong>{saved.email}</strong>.
            </p>
            <fieldset disabled={busy}>
              <label>
                {translate('Ny e-postadresse')}
                <input
                  type="email"
                  autoComplete="email"
                  required
                  maxLength={254}
                  readOnly={sent}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>
              {sent ? (
                <>
                  <p>
                    {translate(
                      'Vi har sendt en kode til hver adresse. Kodene gjelder i 15 minutter.',
                    )}
                  </p>
                  <div className="account-fields">
                    <label>
                      {translate('Kode fra nåværende adresse')}
                      <input
                        name="currentCode"
                        required
                        inputMode="numeric"
                        maxLength={6}
                        pattern="[0-9]{6}"
                      />
                    </label>
                    <label>
                      {translate('Kode fra ny adresse')}
                      <input
                        name="newCode"
                        required
                        inputMode="numeric"
                        maxLength={6}
                        pattern="[0-9]{6}"
                      />
                    </label>
                  </div>
                  <div className="account-buttons">
                    <button data-tone="success" className="account-primary">
                      {translate('Bekreft endring')}
                    </button>
                    <button
                      data-tone="neutral"
                      type="button"
                      onClick={() => {
                        setSent(false);
                        setError('');
                      }}
                    >
                      {translate('Avbryt')}
                    </button>
                  </div>
                </>
              ) : (
                <button
                  data-tone="primary"
                  disabled={
                    !email.trim() ||
                    email.trim().toLowerCase() === saved.email.toLowerCase()
                  }
                >
                  {translate('Send bekreftelseskoder')}
                </button>
              )}
            </fieldset>
            {feedback('email')}
          </form>
          <section>
            <h2>
              <Link2 /> {translate('Tilkoblede kontoer')}
            </h2>
            <p>
              {translate('Bruk disse kontoene til å logge inn på Humbites.')}
            </p>
            {social && !notice && !error && (
              <p role={social === 'connected' ? 'status' : 'alert'}>
                {social === 'connected'
                  ? translate('Kontoen er koblet til.')
                  : social === 'existing'
                    ? translate('Kontoen er allerede tilkoblet.')
                    : social === 'cancelled'
                      ? translate('Tilkoblingen ble avbrutt.')
                      : translate(
                          'Kunne ikke koble til kontoen. Prøv igjen senere.',
                        )}
              </p>
            )}
            {['google', 'apple'].map((provider) => {
              const name = provider === 'google' ? 'Google' : 'Apple';
              const linked = saved.providers.includes(provider);
              const last =
                linked && !saved.hasPassword && saved.providers.length === 1;
              const available = provider === 'google' || appleEnabled;
              return (
                <div key={provider} className="account-provider">
                  <div>
                    <strong>{name}</strong>
                    <small>
                      {linked ? (
                        <>
                          <Check size={15} /> {translate('Tilkoblet')}
                        </>
                      ) : available ? (
                        translate('Ikke tilkoblet')
                      ) : (
                        translate(
                          'Ikke tilgjengelig på denne enheten eller i dette miljøet',
                        )
                      )}
                    </small>
                    {last && (
                      <small>
                        {translate(
                          'Koble til en annen konto før du fjerner denne.',
                        )}
                      </small>
                    )}
                  </div>
                  {linked ? (
                    <button
                      data-tone="danger"
                      disabled={busy || last}
                      onClick={async () => {
                        if (
                          await confirm({
                            title: translate('Koble fra') + ' ' + name + '?',
                            message: translate(
                              'Du kan ikke lenger logge inn med denne kontoen.',
                            ),
                            tone: 'danger',
                            confirmLabel: translate('Koble fra'),
                          })
                        )
                          void run('links', async () => {
                            await post('owner/profile/disconnect', {
                              provider,
                            });
                            const providers = saved.providers.filter(
                              (p) => p !== provider,
                            );
                            setSaved({ ...saved, providers });
                            setDraft({ ...draft, providers });
                            setNotice(name + ' ' + translate('er koblet fra.'));
                          });
                      }}
                    >
                      {translate('Koble fra')}
                    </button>
                  ) : (
                    available && (
                      <form
                        action={
                          '/api/booking/owner/social/' + provider + '/connect'
                        }
                        method="post"
                      >
                        <button
                          data-tone="secondary"
                          disabled={busy || !!dirty || sent}
                        >
                          {translate('Koble til')}
                        </button>
                      </form>
                    )
                  )}
                </div>
              );
            })}
            {(dirty || sent) && (
              <small>
                {translate('Fullfør endringene før du kobler til en konto.')}
              </small>
            )}
            {feedback('links')}
          </section>
        </>
      )}
    </main>
  );
}
