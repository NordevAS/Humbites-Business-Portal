'use client';
import { usePortalLanguage } from '@/features/owner/i18n/Language';
import {
  type ReactNode,
  type Ref,
  useImperativeHandle,
  useEffect,
  useRef,
  useState,
} from 'react';
import { api, post, errorMessage } from '@/lib/booking/client';
import { Tabs } from 'radix-ui';
import { Send, ArrowLeft } from 'lucide-react';
import { ChatAlerts, useLive } from './ChatAlerts';
import { statusLabel } from '@/lib/booking/types';
import { useConversation } from './useConversation';
import './seller-inbox.css';

function CustomerPhoto({ src }: { src?: string | null }) {
  const [failed, setFailed] = useState<string>();
  if (!src || failed === src) return null;
  return (
    <img
      className="customer-avatar"
      src={src}
      alt=""
      onError={() => setFailed(src)}
    />
  );
}

type Thread = {
  id: number;
  closedAt?: string | null;
  name: string;
  customerAvatarUrl?: string | null;
  preview: string;
  unread: number;
  updatedAt: string;
  lastSender: 'guest' | 'seller';
};
type Page = { data: Thread[]; pages: number; waiting: number };
export type InboxHandle = { openThread: (id: number, name: string) => void };
type Props = {
  ref?: Ref<InboxHandle>;
  path: string;
  refresh: number;
  visible: boolean;
  openMessages: (select: () => void) => void;
  onWaiting: (count: number) => void;
  onDirty: (value: boolean) => void;
  onBusy: (value: boolean) => void;
};
const date = (value: string, locale: string) =>
  new Date(value).toLocaleString(locale, {
    dateStyle: 'short',
    timeStyle: 'short',
  });

export function SellerInbox({
  ref,
  path,
  refresh,
  visible,
  openMessages,
  onWaiting,
  onDirty,
  onBusy,
}: Props) {
  const { translate, language, locale } = usePortalLanguage();
  const update = useLive(path, 'guest');
  const [closed, setClosed] = useState(false);
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<Page>();
  const [failure, setFailure] = useState('');
  const [selected, setSelected] = useState<Thread>();
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const [revision, setRevision] = useState(0);
  const [notice, setNotice] = useState<Thread>();
  useImperativeHandle(
    ref,
    () => ({
      openThread(id, name) {
        setNotice(undefined);
        setSelected({
          id,
          name,
          preview: '',
          unread: 0,
          updatedAt: '',
          lastSender: 'guest',
        });
      },
    }),
    [],
  );
  const opened = useRef<number | undefined>(undefined);
  const [destination, setDestination] = useState('');
  useEffect(() => {
    setDestination(location.pathname.replace(/\/$/, ''));
    const id = Number(new URLSearchParams(location.search).get('thread'));
    if (!visible || !Number.isSafeInteger(id) || id <= 0) return;
    let active = true;
    void api<Pick<Thread, 'name' | 'customerAvatarUrl'>>(path + '/' + id)
      .then((item) => {
        if (active)
          setSelected({
            id,
            name: item.name,
            customerAvatarUrl: item.customerAvatarUrl,
            preview: '',
            updatedAt: '',
            lastSender: 'guest',
            unread: 0,
          });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [path]);
  useEffect(() => {
    setNotice(undefined);
    if (!update || opened.current === update.messageId) return;
    if (visible && selected?.id === update.thread) {
      opened.current = update.messageId;
      return;
    }
    let active = true;
    void api<{
      name: string;
      customerAvatarUrl?: string | null;
      data: { id: number; text: string; readAt?: string }[];
    }>(path + '/' + update.thread)
      .then((item) => {
        const message = item.data.find((m) => m.id === update.messageId);
        if (active && message && !message.readAt)
          setNotice({
            id: update.thread,
            name: item.name,
            customerAvatarUrl: item.customerAvatarUrl,
            preview: message.text.slice(0, 120),
            updatedAt: '',
            lastSender: 'guest',
            unread: 1,
          });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [update, path, visible, selected?.id]);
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
    let pending = false,
      queued = false;
    async function load() {
      if (document.hidden) return;
      if (pending) {
        queued = true;
        return;
      }
      pending = true;
      try {
        const data = await api<Page>(
          path + '?page=' + page + (closed ? '&closed=1' : ''),
        );
        if (active) {
          if (page > Math.max(1, data.pages)) setPage(Math.max(1, data.pages));
          setResult(data);
          onWaiting(data.waiting);
          setFailure('');
        }
      } catch (error) {
        if (active) setFailure(errorMessage(error));
      } finally {
        pending = false;
        if (queued && active) {
          queued = false;
          void load();
        }
      }
    }
    window.addEventListener('chat-refresh', load);
    document.addEventListener('visibilitychange', load);
    void load();
    const timer = setInterval(load, visible ? 6000 : 30000);
    return () => {
      active = false;
      window.removeEventListener('chat-refresh', load);
      document.removeEventListener('visibilitychange', load);
      clearInterval(timer);
    };
  }, [path, page, closed, refresh, revision, visible, onWaiting]);
  const toast = notice && (
    <button
      className="chat-toast"
      type="button"
      onClick={() =>
        openMessages(() => {
          opened.current = update?.messageId;
          setSelected(notice);
          setNotice(undefined);
        })
      }
    >
      <strong>
        <CustomerPhoto src={notice.customerAvatarUrl} />
        {notice.name}
      </strong>
      <span>{notice.preview}</span>
    </button>
  );
  if (!visible) return toast;
  const alerts = (
    <ChatAlerts
      english={language === 'en'}
      path={path}
      destination={destination}
    />
  );
  return (
    <section
      className="seller-inbox service-card"
      aria-label={translate('Kundemeldinger')}
    >
      {toast}
      {failure && <p role="alert">{translate(failure)}</p>}
      {selected ? (
        <Conversation
          key={selected.id}
          alerts={alerts}
          path={path + '/' + selected.id}
          customer={selected.name}
          customerAvatarUrl={selected.customerAvatarUrl}
          text={drafts[selected.id] ?? ''}
          setText={(text) =>
            setDrafts((current) => ({ ...current, [selected.id]: text }))
          }
          onBusy={onBusy}
          back={(archived) => {
            if (archived !== closed) {
              setClosed(archived);
              setPage(1);
              setResult(undefined);
            }
            if (archived) setDrafts((prev) => ({ ...prev, [selected.id]: '' }));
            setRevision((n) => n + 1);
            setSelected(undefined);
          }}
          sent={() => setRevision((n) => n + 1)}
          refresh={refresh}
        />
      ) : (
        <Tabs.Root
          value={closed ? 'closed' : 'active'}
          onValueChange={(value) => {
            setClosed(value === 'closed');
            setPage(1);
            setResult(undefined);
            setFailure('');
          }}
        >
          <div className="chat-toolbar">
            <Tabs.List className="chat-tabs" aria-label={translate('Samtaler')}>
              <Tabs.Trigger value="active">{translate('Aktive')}</Tabs.Trigger>
              <Tabs.Trigger value="closed">{translate('Lukkede')}</Tabs.Trigger>
            </Tabs.List>
            {alerts}
          </div>
          <small className="chat-retention">
            {translate(
              'Inaktive samtaler slettes 30 dager etter at de lukkes.',
            )}
          </small>
          {['active', 'closed'].map((value) => (
            <Tabs.Content key={value} value={value} className="chat-panel">
              {!result && !failure && (
                <p role="status">{translate('Henter samtaler …')}</p>
              )}
              {closed && result && !result.data.length && (
                <p>{translate('Ingen lukkede samtaler.')}</p>
              )}
              {!closed && result && !result.data.length && (
                <>
                  <h2>{translate('Ingen samtaler ennå')}</h2>
                  <p>
                    {translate(
                      'Her ser du meldinger fra kunder som velger «Kontakt selger» på menyen.',
                    )}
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
                    <CustomerPhoto src={thread.customerAvatarUrl} />
                    {thread.name} · #{thread.id}{' '}
                    {thread.unread > 0 && (
                      <span className="chat-count">{thread.unread}</span>
                    )}
                  </strong>
                  <small>
                    {date(thread.closedAt ?? thread.updatedAt, locale)}
                  </small>
                  <span>
                    {!closed && drafts[thread.id]
                      ? translate('Utkast:') + ' ' + drafts[thread.id]
                      : (thread.lastSender === 'seller'
                          ? translate('Du:') + ' '
                          : '') + thread.preview}
                  </span>
                  {thread.closedAt ? (
                    <b>{translate('Lukket')}</b>
                  ) : (
                    thread.lastSender === 'guest' && (
                      <b>{translate('Venter på svar')}</b>
                    )
                  )}
                </button>
              ))}
              {result && result.pages > 1 && (
                <footer>
                  <button
                    data-tone="neutral"
                    className="button"
                    disabled={page === 1}
                    onClick={() => setPage(page - 1)}
                  >
                    {translate('Forrige')}
                  </button>
                  {translate('Side')} {page} {translate('av')} {result.pages}
                  <button
                    data-tone="neutral"
                    className="button"
                    disabled={page >= result.pages}
                    onClick={() => setPage(page + 1)}
                  >
                    {translate('Neste')}
                  </button>
                </footer>
              )}
            </Tabs.Content>
          ))}
        </Tabs.Root>
      )}
    </section>
  );
}

function Conversation({
  alerts,
  path,
  customer: initialName,
  customerAvatarUrl: initialPhoto,
  text,
  setText,
  onBusy,
  back,
  sent,
  refresh,
}: {
  path: string;
  alerts: ReactNode;
  customer: string;
  customerAvatarUrl?: string | null;
  text: string;
  setText: (text: string) => void;
  onBusy: Props['onBusy'];
  back: (archived: boolean) => void;
  sent: () => void;
  refresh: number;
}) {
  const { translate, locale } = usePortalLanguage();
  const { removed, history, offline, send, feed, scroll, older, loadingOlder } =
    useConversation(path, refresh);
  const customer = history?.name || initialName;
  const customerAvatarUrl = history ? history.customerAvatarUrl : initialPhoto;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const sending = useRef(false);
  const [confirmHide, setConfirmHide] = useState(false);
  async function hide() {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    onBusy(true);
    setError('');
    try {
      await post(path, { action: 'hide' });
      back(true);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      sending.current = false;
      setBusy(false);
      onBusy(false);
    }
  }
  return (
    <>
      <header>
        <button
          data-tone="neutral"
          className="button"
          disabled={busy}
          onClick={() => back(!!history?.closedAt || removed)}
        >
          <ArrowLeft size={16} /> {translate('Alle samtaler')}
        </button>
        <h2>
          <CustomerPhoto src={customerAvatarUrl} />
          {customer}
        </h2>
        {alerts}
      </header>
      {offline && (
        <p role="alert">
          {translate('Kunne ikke hente meldinger. Prøver igjen …')}
        </p>
      )}
      {removed ? (
        <p>{translate('Samtalen er fjernet.')}</p>
      ) : !history ? (
        <p role="status">{translate('Henter samtalen …')}</p>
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
                data-tone="secondary"
                className="button"
                disabled={loadingOlder}
                onClick={older}
              >
                {translate('Vis eldre meldinger')}
              </button>
            )}
            {history.data.map((item) => (
              <div key={item.id} data-mine={item.sender === 'seller'}>
                {item.sender === 'guest' && (
                  <CustomerPhoto src={customerAvatarUrl} />
                )}
                <small>
                  {item.sender === 'seller' ? translate('Du') : customer} ·{' '}
                  {date(item.createdAt, locale)}
                </small>
                {item.booking ? (
                  <article className="chat-booking">
                    <span>
                      {translate('Bestillingsforespørsel ·')}{' '}
                      {item.booking.foodtruckName}
                    </span>
                    <strong>
                      {new Date(
                        item.booking.date + 'T12:00:00',
                      ).toLocaleDateString(locale, {
                        dateStyle: 'medium',
                      })}{' '}
                      · {item.booking.startTime}
                    </strong>
                    <span>
                      {item.booking.guestCount} {translate('gjester ·')}{' '}
                      {new Intl.NumberFormat(locale, {
                        style: 'currency',
                        currency: item.booking.currency,
                      }).format(item.booking.totalMinor / 100)}
                    </span>
                    <b>{translate(statusLabel[item.booking.status])}</b>
                  </article>
                ) : (
                  <p>{item.text}</p>
                )}
              </div>
            ))}
          </div>
          {history.closedAt ? (
            <div className="chat-closed">
              <p>
                {translate(
                  'Chatten er lukket. Bare kunden kan åpne den igjen. Lukket',
                )}{' '}
                {date(history.closedAt, locale)}
                {translate(
                  '. Samtalen slettes for begge parter 30 dager etter lukking.',
                )}
              </p>
              {confirmHide ? (
                <>
                  <p>
                    {translate(
                      'Fjerne samtalen fra bedriftens innboks? Kunden beholder sin historikk.',
                    )}
                  </p>
                  <button
                    data-tone="neutral"
                    className="button"
                    disabled={busy}
                    onClick={() => setConfirmHide(false)}
                  >
                    {translate('Avbryt')}
                  </button>
                  <button
                    data-tone="danger"
                    className="button"
                    disabled={busy}
                    onClick={hide}
                  >
                    {translate('Slett for bedriften')}
                  </button>
                </>
              ) : (
                <button
                  data-tone="danger"
                  className="button"
                  onClick={() => setConfirmHide(true)}
                >
                  {translate('Slett fra innboksen')}
                </button>
              )}
              {error && <p role="alert">{translate(error)}</p>}
            </div>
          ) : (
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
                aria-label={translate('Melding til') + ' ' + customer}
                placeholder={translate('Skriv en melding …')}
                value={text}
                onChange={(event) => setText(event.target.value)}
              />
              {error && <p role="alert">{translate(error)}</p>}
              <button
                data-tone="primary"
                className="button button-primary"
                disabled={busy || !text.trim()}
              >
                <Send size={16} />
                {busy ? translate('Sender …') : translate('Send melding')}
              </button>
            </form>
          )}
        </>
      )}
    </>
  );
}
