import { usePortalLanguage } from '@/features/owner/i18n/Language';
import { useEffect, useRef, useState } from 'react';
import { UserPlus } from 'lucide-react';
import { api, ApiError, errorMessage } from '@/lib/booking/client';
import type { Option, User } from './OwnerSession';
import { accessLabel, roster, type Member } from './business-members';
import styles from './BusinessMembers.module.css';

function Avatar({ name, url }: { name: string; url?: string | null }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className={styles.avatar} aria-hidden="true">
      {url && !failed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={url}
          referrerPolicy="no-referrer"
          alt=""
          onError={() => setFailed(true)}
        />
      ) : (
        name
          .split(/\s+/)
          .slice(0, 2)
          .map((part) => part[0])
          .join('')
          .toUpperCase()
      )}
    </span>
  );
}

function MemberSkeleton() {
  return (
    <ul className={styles.skeleton} aria-hidden="true">
      {(['owner', 'active', 'invited'] as const).map((status) => (
        <li key={status} className={styles.row}>
          <div className={styles.person}>
            <span className={styles.avatar} />
            <div className={styles.identity}>
              <span className={styles.nameLine} />
              <span className={styles.emailLine} />
            </div>
          </div>
          <div className={styles.access}>
            <span className={styles.scope} />
            <span className={styles.badge} />
          </div>
          <div className={styles.actions}>
            {status === 'active' && <span className={styles.transfer} />}
            {status !== 'owner' && <span className={styles.manage} />}
          </div>
        </li>
      ))}
    </ul>
  );
}

export function BusinessMembers({
  business,
  businessName,
  trucks,
  user,
}: {
  business: string;
  businessName: string;
  trucks: Option[];
  user: User;
}) {
  const { translate } = usePortalLanguage();
  const path = 'owner/businesses/' + business + '/members';
  const [members, setMembers] = useState<Member[]>();
  const [canEdit, setCanEdit] = useState(false);
  const [recipient, setRecipient] = useState<Member>();
  const transferDialog = useRef<HTMLDialogElement>(null);
  const isOwner = members?.some(
    (m) => m.status === 'owner' && String(m.userId) === String(user.id),
  );
  const [attempt, retry] = useState(0);
  const [unavailable, setUnavailable] = useState(false);
  const [notice, setNotice] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  const [editing, setEditing] = useState<Member>();
  const [ids, setIds] = useState<number[] | null>([]);
  const [remove, setRemove] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let current = true;
    api(path)
      .then((result) => {
        if (current) {
          const list = roster.parse(result);
          setMembers(list.data);
          setCanEdit(list.canEditAccess);
        }
      })
      .catch(() => {
        if (current) setUnavailable(true);
      });
    return () => {
      current = false;
    };
  }, [path, attempt]);

  async function transfer(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!recipient || busy || !isOwner) return;
    const confirmation = String(
      new FormData(event.currentTarget).get('confirmation') ?? '',
    );
    if (confirmation.trim().toLowerCase() !== recipient.email.toLowerCase()) {
      setError('E-postadressen må stemme med mottakerens.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const { userId, email, role } = recipient;
      await api('owner/businesses/' + business + '/transfer-ownership', {
        method: 'POST',
        body: JSON.stringify({ userId, email, role }),
      });
      window.location.replace('/portal');
    } catch (cause) {
      setError(
        cause instanceof ApiError && cause.status === 409
          ? 'Eier eller medlem har endret seg. Last siden på nytt.'
          : errorMessage(cause),
      );
      setBusy(false);
    }
  }

  function open(member?: Member) {
    dialog.current?.querySelector('form')?.reset();
    setEditing(member);
    setIds(
      member
        ? (member.foodtruckIds?.filter((id) =>
            trucks.some((t) => Number(t.id) === id),
          ) ?? null)
        : trucks.length
          ? []
          : null,
    );
    setRemove(false);
    setError('');
    setNotice('');
    dialog.current?.showModal();
  }
  const removal =
    editing?.status === 'invited'
      ? 'Trekk tilbake invitasjon'
      : 'Fjern tilgang';
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canEdit || busy || !members || (!remove && ids?.length === 0)) return;
    const email = String(
      new FormData(event.currentTarget).get('email') ?? '',
    ).trim();
    if (
      !editing &&
      members.some((m) => m.email.toLowerCase() === email.toLowerCase())
    ) {
      setError('Denne e-postadressen er allerede registrert eller invitert.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await api(editing ? path + '/' + editing.id : path, {
        method: remove ? 'DELETE' : editing ? 'PATCH' : 'POST',
        body: remove
          ? '{}'
          : JSON.stringify({ foodtruckIds: ids, ...(!editing && { email }) }),
      });
      dialog.current?.close();
      setNotice(
        remove
          ? editing?.status === 'invited'
            ? 'Invitasjonen er trukket tilbake.'
            : 'Tilgangen er fjernet.'
          : editing
            ? 'Tilgangen er oppdatert.'
            : translate('Invitasjonen er sendt til') + ' ' + email + '.',
      );
      setMembers(undefined);
      retry((n) => n + 1);
    } catch (cause) {
      setError(
        cause instanceof ApiError && cause.status === 429
          ? 'For mange invitasjoner. Prøv igjen om en time.'
          : cause instanceof ApiError && cause.status === 409
            ? 'Adressen er allerede registrert eller invitert.'
            : cause instanceof ApiError && cause.status === 502 && !editing
              ? 'Kunne ikke sende invitasjonen. Prøv igjen senere.'
              : errorMessage(cause),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      className={styles.team}
      aria-label={translate('Medlemmer og tilgang')}
    >
      <div className={styles.header}>
        <h2>{translate('Medlemmer og tilgang')}</h2>
        {!unavailable && !members && (
          <span className={styles.invitePlaceholder} aria-hidden="true" />
        )}
        {canEdit && members && (
          <button data-tone="secondary" onClick={() => open()}>
            <UserPlus size={18} />
            {translate('Inviter medlem')}
          </button>
        )}
      </div>
      {notice && <p role="status">{translate(notice)}</p>}
      {unavailable ? (
        <div className={styles.row}>
          <p role="alert">{translate('Kunne ikke hente medlemslisten.')}</p>
          <button
            data-tone="neutral"
            onClick={() => {
              setUnavailable(false);
              retry((n) => n + 1);
            }}
          >
            {translate('Prøv igjen')}
          </button>
        </div>
      ) : !members ? (
        <>
          <span role="status" className="sr-only">
            {translate('Henter medlemmer …')}
          </span>
          <MemberSkeleton />
        </>
      ) : !members.length ? (
        <p>{translate('Ingen medlemmer ennå.')}</p>
      ) : (
        <ul>
          {members.map((member) => {
            const self = String(member.userId) === String(user.id);
            const name = member.name?.trim();
            return (
              <li key={member.id} className={styles.row}>
                <div className={styles.person}>
                  <Avatar name={name || member.email} url={member.photoUrl} />
                  <div className={styles.identity}>
                    <strong>
                      {name || member.email}
                      {self && ' (deg)'}
                    </strong>
                    {name && <div>{member.email}</div>}
                  </div>
                </div>
                <div className={styles.access}>
                  <span className={styles.scope}>
                    {accessLabel(member.foodtruckIds, trucks, translate)}
                  </span>
                  <span
                    className={styles.badge}
                    data-pending={member.status === 'invited'}
                  >
                    {
                      {
                        owner: translate('Eier'),
                        active:
                          member.role === 'MANAGER'
                            ? translate('Leder')
                            : member.role === 'EMPLOYEE'
                              ? translate('Ansatt')
                              : translate('Medlem'),
                        invited: translate('Invitert'),
                      }[member.status]
                    }
                  </span>
                </div>
                <div className={styles.actions}>
                  {canEdit &&
                    isOwner &&
                    !self &&
                    member.status === 'active' &&
                    member.userId &&
                    (member.role === 'MANAGER' ||
                      member.role === 'EMPLOYEE') && (
                      <button
                        data-tone="secondary"
                        aria-label={
                          translate('Overfør eierskap til') + ' ' + member.email
                        }
                        onClick={() => {
                          setRecipient(member);
                          setError('');
                          transferDialog.current
                            ?.querySelector('form')
                            ?.reset();
                          transferDialog.current?.showModal();
                        }}
                      >
                        {translate('Overfør eierskap')}
                      </button>
                    )}
                  {canEdit && !self && member.status !== 'owner' && (
                    <button
                      data-tone="neutral"
                      aria-label={
                        translate('Administrer tilgang for') +
                        ' ' +
                        member.email
                      }
                      onClick={() => open(member)}
                    >
                      {translate('Administrer')}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <dialog
        className="business-dialog"
        ref={transferDialog}
        aria-labelledby="transfer-title"
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        <form onSubmit={transfer}>
          <h2 id="transfer-title">{translate('Overfør eierskap')}</h2>
          <p>
            {translate('Du gir')}{' '}
            <strong>
              {recipient?.name} ({recipient?.email})
            </strong>{' '}
            {translate('eierskapet til')} <strong>{businessName}</strong>{' '}
            {translate('og alle matvognene. Du blir')}{' '}
            {recipient?.role === 'MANAGER'
              ? translate('leder')
              : translate('ansatt')}{' '}
            {translate('og mister eiertilgangen. Du overtar tilgangen til')}{' '}
            {recipient &&
              accessLabel(recipient.foodtruckIds, trucks, translate)}
            {translate('. Bare en eier kan overføre eierskapet tilbake.')}
          </p>
          <label>
            {' '}
            {translate('Skriv inn mottakerens e-postadresse for å bekrefte')}
            <input
              type="email"
              required
              autoComplete="off"
              disabled={busy}
              name="confirmation"
              onChange={() => setError('')}
            />
          </label>
          {error && <p role="alert">{translate(error)}</p>}
          <div className="business-dialog-actions">
            <button
              type="button"
              data-tone="neutral"
              disabled={busy}
              onClick={() => transferDialog.current?.close()}
            >
              {translate('Avbryt')}
            </button>
            <button data-tone="danger" disabled={busy}>
              {busy
                ? translate('Overfører …')
                : translate('Bekreft eierskifte')}
            </button>
          </div>
        </form>
      </dialog>
      <dialog
        ref={dialog}
        className="business-dialog"
        aria-labelledby="member-title"
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        <form onSubmit={submit} onChange={() => setError('')}>
          <h2 id="member-title">
            {remove
              ? translate(removal)
              : editing
                ? translate('Administrer tilgang')
                : translate('Inviter medlem')}
          </h2>
          {editing && <p>{editing.email}</p>}
          {remove ? (
            <p>
              {editing?.status === 'invited'
                ? translate('Invitasjonen vil ikke lenger kunne brukes.')
                : translate(
                    'Medlemmet mister tilgangen til bedriften og alle matvognene.',
                  )}
            </p>
          ) : (
            <fieldset disabled={busy} className={styles.options}>
              {!editing && (
                <label>
                  {translate('E-postadresse')}
                  <input
                    name="email"
                    type="email"
                    required
                    placeholder="navn@eksempel.no"
                  />
                </label>
              )}
              <label>
                <input
                  type="radio"
                  name="scope"
                  checked={ids === null}
                  onChange={() => setIds(null)}
                />
                {translate('Hele bedriften, inkludert nye matvogner')}
              </label>
              <label>
                <input
                  type="radio"
                  name="scope"
                  disabled={!trucks.length}
                  checked={ids !== null}
                  onChange={() => setIds([])}
                />
                {translate('Kun valgte matvogner')}
              </label>
              <small>
                {translate(
                  'Medlemmer kan administrere valgte matvogner. Bare tilgang til hele bedriften inkluderer felles meldinger. Kun eiere kan endre medlemskap.',
                )}
              </small>
              {ids && (
                <div className={styles.trucks}>
                  {trucks.map((t) => {
                    const id = Number(t.id);
                    return (
                      <label key={id}>
                        <input
                          type="checkbox"
                          checked={ids.includes(id)}
                          onChange={(e) =>
                            setIds(
                              e.target.checked
                                ? [...ids, id]
                                : ids.filter((i) => i !== id),
                            )
                          }
                        />
                        {t.name || translate('Matvogn') + ' ' + id}
                      </label>
                    );
                  })}
                </div>
              )}
              {editing && (
                <button
                  type="button"
                  data-tone="danger"
                  onClick={() => {
                    setError('');
                    setRemove(true);
                  }}
                >
                  {translate(removal)}
                </button>
              )}
            </fieldset>
          )}
          {!canEdit && (
            <p role="status">
              {unavailable || members
                ? translate('Invitasjoner er midlertidig utilgjengelige.')
                : translate('Henter medlemmer …')}
            </p>
          )}
          {error && <p role="alert">{translate(error)}</p>}
          <div className="business-dialog-actions">
            <button
              type="button"
              data-tone="neutral"
              disabled={busy}
              onClick={() => dialog.current?.close()}
            >
              {translate('Avbryt')}
            </button>
            <button
              data-tone={remove ? 'danger' : 'primary'}
              disabled={
                busy || !canEdit || !members || (!remove && ids?.length === 0)
              }
            >
              {busy
                ? translate('Vent …')
                : remove
                  ? translate(removal)
                  : editing
                    ? translate('Lagre tilgang')
                    : translate('Send invitasjon')}
            </button>
          </div>
        </form>
      </dialog>
    </section>
  );
}
