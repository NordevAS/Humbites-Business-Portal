'use client';
import { useEffect, useRef, useState } from 'react';
import { api, errorMessage } from '@/lib/booking/client';
import { Send, ArrowLeft } from 'lucide-react';
import { useConversation } from './useConversation';
import './seller-inbox.css';

type Thread = {
  id: number;
  name: string;
  customerAvatarUrl?: string | null;
  preview: string;
  updatedAt: string;
  lastSender: 'guest' | 'seller';
};
type Page = { data: Thread[]; pages: number; waiting: number };
type Props = {
  path: string;
  refresh: number;
  visible: boolean;
  onWaiting: (count: number) => void;
  onDirty: (value: boolean) => void;
  onBusy: (value: boolean) => void;
};
const date = (value: string) =>
  new Date(value).toLocaleString('nb-NO', {
    dateStyle: 'short',
    timeStyle: 'short',
  });

export function SellerInbox({
  path,
  refresh,
  visible,
  onWaiting,
  onDirty,
  onBusy,
}: Props) {
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<Page>();
  const [failure, setFailure] = useState('');
  const [selected, setSelected] = useState<Thread>();
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const [revision, setRevision] = useState(0);
  const dirty = Object.values(drafts).some((value) => value.trim());
  useEffect(() => {
    if (!visible) return;
    onDirty(dirty);
    return () => onDirty(false);
  }, [dirty, visible, onDirty]);
  useEffect(() => {
    if (!visible) return;
    return () => {
      setDrafts({});
      setSelected(undefined);
    };
  }, [visible]);
  useEffect(() => {
    let active = true;
    let pending = false;
    async function load() {
      if (document.hidden || pending) return;
      pending = true;
      try {
        const data = await api<Page>(path + '?page=' + page);
        if (active) {
          setResult(data);
          onWaiting(data.waiting);
          setFailure('');
        }
      } catch (error) {
        if (active) setFailure(errorMessage(error));
      } finally {
        pending = false;
      }
    }
    void load();
    const timer = setInterval(load, visible ? 6000 : 30000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [path, page, refresh, revision, visible, onWaiting]);
  if (!visible) return null;
  return (
    <section className="seller-inbox service-card" aria-label="Kundemeldinger">
      {failure && <p role="alert">{failure}</p>}
      {selected ? (
        <Conversation
          key={selected.id}
          path={path + '/' + selected.id}
          customer={selected.name}
          customerAvatarUrl={selected.customerAvatarUrl}
          text={drafts[selected.id] ?? ''}
          setText={(text) =>
            setDrafts((current) => ({ ...current, [selected.id]: text }))
          }
          onBusy={onBusy}
          back={() => setSelected(undefined)}
          sent={() => setRevision((n) => n + 1)}
          refresh={refresh}
        />
      ) : (
        <>
          {!result && !failure && <p role="status">Henter samtaler …</p>}
          {result && !result.data.length && (
            <>
              <h2>Ingen samtaler ennå</h2>
              <p>
                Her ser du meldinger fra kunder som velger «Kontakt selger» på
                menyen.
              </p>
            </>
          )}
          {result?.data.map((thread) => (
            <button
              key={thread.id}
              className="seller-row"
              onClick={() => setSelected(thread)}
            >
              <strong>
                {thread.name} · #{thread.id}
              </strong>
              <small>{date(thread.updatedAt)}</small>
              <span>
                {drafts[thread.id]
                  ? 'Utkast: ' + drafts[thread.id]
                  : (thread.lastSender === 'seller' ? 'Du: ' : '') +
                    thread.preview}
              </span>
              {thread.lastSender === 'guest' && <b>Venter på svar</b>}
            </button>
          ))}
          {result && result.pages > 1 && (
            <footer>
              <button
                className="button"
                disabled={page === 1}
                onClick={() => setPage(page - 1)}
              >
                Forrige
              </button>
              Side {page} av {result.pages}
              <button
                className="button"
                disabled={page >= result.pages}
                onClick={() => setPage(page + 1)}
              >
                Neste
              </button>
            </footer>
          )}
        </>
      )}
    </section>
  );
}

function Conversation({
  path,
  customer,
  customerAvatarUrl,
  text,
  setText,
  onBusy,
  back,
  sent,
  refresh,
}: {
  path: string;
  customer: string;
  customerAvatarUrl?: string | null;
  text: string;
  setText: (text: string) => void;
  onBusy: Props['onBusy'];
  back: () => void;
  sent: () => void;
  refresh: number;
}) {
  const { history, offline, send, feed, scroll, older, loadingOlder } =
    useConversation(path, refresh);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const sending = useRef(false);
  return (
    <>
      <header>
        <button className="button" disabled={busy} onClick={back}>
          <ArrowLeft size={16} /> Alle samtaler
        </button>
        <h2>{customer}</h2>
      </header>
      {offline && (
        <p role="alert">Kunne ikke hente meldinger. Prøver igjen …</p>
      )}
      {!history ? (
        <p role="status">Henter samtalen …</p>
      ) : (
        <>
          <div
            className="seller-feed"
            ref={feed}
            onScroll={scroll}
            role="log"
            aria-label={customer}
          >
            {history.more && (
              <button
                className="button"
                disabled={loadingOlder}
                onClick={older}
              >
                Vis eldre meldinger
              </button>
            )}
            {history.data.map((item) => (
              <div key={item.id} data-mine={item.sender === 'seller'}>
                {item.sender === 'guest' && customerAvatarUrl && (
                  <img className="customer-avatar" src={customerAvatarUrl} alt="" />
                )}
                <small>
                  {item.sender === 'seller' ? 'Du' : customer} ·{' '}
                  {date(item.createdAt)}
                </small>
                <p>{item.text}</p>
              </div>
            ))}
          </div>
          <form
            onSubmit={async (event) => {
              event.preventDefault();
              if (sending.current || !text.trim()) return;
              sending.current = true;
              setBusy(true);
              onBusy(true);
              setError('');
              try {
                await send(text.trim());
                setText('');
                sent();
              } catch (cause) {
                setError(errorMessage(cause));
              } finally {
                sending.current = false;
                setBusy(false);
                onBusy(false);
              }
            }}
          >
            <textarea
              required
              rows={3}
              maxLength={2000}
              disabled={busy}
              aria-label={'Melding til ' + customer}
              placeholder="Skriv en melding …"
              value={text}
              onChange={(event) => setText(event.target.value)}
            />
            {error && <p role="alert">{error}</p>}
            <button
              className="button button-primary"
              disabled={busy || !text.trim()}
            >
              <Send size={16} />
              {busy ? 'Sender …' : 'Send melding'}
            </button>
          </form>
        </>
      )}
    </>
  );
}
