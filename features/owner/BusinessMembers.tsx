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

export function BusinessMembers({
  business,
  trucks,
  user,
}: {
  business: string;
  trucks: Option[];
  user: User;
}) {
  const path = 'owner/businesses/' + business + '/members';
  const [members, setMembers] = useState<Member[]>();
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
        if (current) setMembers(roster.parse(result).data);
      })
      .catch(() => {
        if (current) setUnavailable(true);
      });
    return () => {
      current = false;
    };
  }, [path, attempt]);

  function open(member?: Member) {
    dialog.current?.querySelector('form')?.reset();
    setEditing(member);
    setIds(member ? member.foodtruckIds : trucks.length ? [] : null);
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
    if (busy || !members || (!remove && ids?.length === 0)) return;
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
          ? undefined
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
            : 'Invitasjonen er sendt til ' + email + '.',
      );
      setMembers(undefined);
      retry((n) => n + 1);
    } catch (cause) {
      setError(
        cause instanceof ApiError && cause.status === 409
          ? 'Adressen er allerede registrert eller invitert.'
          : errorMessage(cause),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={styles.team} aria-label="Medlemmer og tilgang">
      <div className={styles.header}>
        <h2>Medlemmer og tilgang</h2>
        <button data-tone="secondary" onClick={() => open()}>
          <UserPlus size={18} />
          Inviter medlem
        </button>
      </div>
      {notice && <p role="status">{notice}</p>}
      {unavailable ? (
        <div className={styles.row}>
          <p role="alert">
            Medlemslisten er utilgjengelig. Du kan ikke endre tilganger eller
            sende invitasjoner nå.
          </p>
          <button
            data-tone="neutral"
            onClick={() => {
              setUnavailable(false);
              retry((n) => n + 1);
            }}
          >
            Prøv igjen
          </button>
        </div>
      ) : !members ? (
        <p role="status">Henter medlemmer …</p>
      ) : !members.length ? (
        <p>Ingen medlemmer ennå.</p>
      ) : (
        <ul>
          {members.map((member) => {
            const self = String(member.userId) === String(user.id);
            const name = member.name?.trim();
            return (
              <li key={member.id} className={styles.row}>
                <Avatar name={name || member.email} url={member.photoUrl} />
                <div className={styles.identity}>
                  <strong>
                    {name || member.email}
                    {self && ' (deg)'}
                  </strong>
                  {name && <div>{member.email}</div>}
                </div>
                <span className={styles.scope}>
                  {accessLabel(member.foodtruckIds, trucks)}
                </span>
                <span
                  className={styles.badge}
                  data-pending={member.status === 'invited'}
                >
                  {
                    { owner: 'Eier', active: 'Medlem', invited: 'Invitert' }[
                      member.status
                    ]
                  }
                </span>
                {!self && member.status !== 'owner' && (
                  <button
                    data-tone="neutral"
                    aria-label={'Administrer tilgang for ' + member.email}
                    onClick={() => open(member)}
                  >
                    Administrer
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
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
              ? removal
              : editing
                ? 'Administrer tilgang'
                : 'Inviter medlem'}
          </h2>
          {editing && <p>{editing.email}</p>}
          {remove ? (
            <p>
              {editing?.status === 'invited'
                ? 'Invitasjonen vil ikke lenger kunne brukes.'
                : 'Medlemmet mister tilgangen til bedriften og alle matvognene.'}
            </p>
          ) : (
            <fieldset disabled={busy} className={styles.options}>
              {!editing && (
                <label>
                  E-postadresse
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
                Hele bedriften, inkludert nye matvogner
              </label>
              <label>
                <input
                  type="radio"
                  name="scope"
                  disabled={!trucks.length}
                  checked={ids !== null}
                  onChange={() => setIds([])}
                />
                Kun valgte matvogner
              </label>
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
                        {t.name || 'Matvogn ' + id}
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
                  {removal}
                </button>
              )}
            </fieldset>
          )}
          {!members && (
            <p role="status">
              {unavailable
                ? 'Invitasjoner er midlertidig utilgjengelige.'
                : 'Henter medlemmer …'}
            </p>
          )}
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
            <button
              data-tone={remove ? 'danger' : 'primary'}
              disabled={busy || !members || (!remove && ids?.length === 0)}
            >
              {busy
                ? 'Vent …'
                : remove
                  ? removal
                  : editing
                    ? 'Lagre tilgang'
                    : 'Send invitasjon'}
            </button>
          </div>
        </form>
      </dialog>
    </section>
  );
}
