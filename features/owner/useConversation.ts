import { useEffect, useRef, useState } from 'react';
import { api, post, ApiError } from '@/lib/booking/client';

export type Message = {
  id: number;
  booking?: {
    id: string;
    foodtruckName: string;
    date: string;
    startTime: string;
    guestCount: number;
    totalMinor: number;
    currency: string;
    status: import('@/lib/booking/types').BookingStatus;
  } | null;
  readAt?: string | null;
  sender: 'guest' | 'seller';
  text: string;
  createdAt: string;
};
type History = {
  customerAvatarUrl?: string | null;
  closedAt: string | null;
  data: Message[];
  name: string | null;
  more: boolean;
};

export function mergeMessages(current: Message[], incoming: Message[]) {
  const rows = new Map(
    [...current, ...incoming].map((message) => [message.id, message]),
  );
  return [...rows.values()].sort((a, b) => a.id - b.id);
}

// The parent keys this component by conversation so requests cannot cross threads.
export function useConversation(path: string, refresh: number) {
  const [history, setHistory] = useState<History>();
  const [removed, setRemoved] = useState(false);
  const [offline, setOffline] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const feed = useRef<HTMLDivElement>(null);
  const bottom = useRef(true);
  const last = history?.data.at(-1)?.id;
  useEffect(() => {
    let active = true;
    let pending = false,
      queued = false;
    async function poll() {
      if (document.hidden) return;
      if (pending) {
        queued = true;
        return;
      }
      pending = true;
      try {
        const next = await api<History>(path);

        if (!active) return;
        setHistory((prev) => {
          if (
            !prev ||
            (next.more && next.data[0].id > (prev.data.at(-1)?.id ?? 0))
          )
            return next;
          return {
            customerAvatarUrl: next.customerAvatarUrl,
            closedAt: next.closedAt,
            name: next.name ?? prev.name,
            more: prev.more,
            data: mergeMessages(prev.data, next.data),
          };
        });
        setRemoved(false);
        setOffline(false);
      } catch (error) {
        if (active && error instanceof ApiError && error.status === 404) {
          setHistory(undefined);
          setRemoved(true);
        } else if (active) setOffline(true);
      } finally {
        pending = false;
        if (queued && active) {
          queued = false;
          void poll();
        }
      }
    }
    void poll();
    window.addEventListener('chat-refresh', poll);
    const timer = setInterval(poll, 4000);
    document.addEventListener('visibilitychange', poll);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener('chat-refresh', poll);
      document.removeEventListener('visibilitychange', poll);
    };
  }, [path, refresh]);
  useEffect(() => {
    const el = feed.current;
    if (el && bottom.current) el.scrollTop = el.scrollHeight;
  }, [last]);
  useEffect(() => {
    const unseen = history?.data
      .filter((row) => row.sender === 'guest' && !row.readAt)
      .at(-1);
    if (history?.closedAt || !unseen) return;
    function read() {
      if (document.hidden || !unseen) return;
      void post<{ changed: number }>(path, { readThrough: unseen.id })
        .then(({ changed }) => {
          if (changed) window.dispatchEvent(new Event('chat-refresh'));
        })
        .catch(() => {
          /* Retry on the next history refresh. */
        });
    }
    read();
    document.addEventListener('visibilitychange', read);
    return () => document.removeEventListener('visibilitychange', read);
  }, [history, path]);
  async function older() {
    if (!history?.more || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const next = await api<History>(path + '?before=' + history.data[0].id);
      const el = feed.current;
      const height = el?.scrollHeight ?? 0;
      setHistory(
        (prev) =>
          prev && {
            ...prev,
            more: next.more,
            data: mergeMessages(next.data, prev.data),
          },
      );
      if (el)
        requestAnimationFrame(() => {
          el.scrollTop += el.scrollHeight - height;
        });
    } catch {
      setOffline(true);
    } finally {
      setLoadingOlder(false);
    }
  }
  async function send(text: string, name?: string) {
    const result = await post<{ data: Message; name?: string }>(path, {
      text,
      ...(name ? { name } : {}),
    });
    bottom.current = true;
    setHistory(
      (prev) =>
        prev && {
          ...prev,
          name: result.name ?? prev.name,
          data: mergeMessages(prev.data, [result.data]),
        },
    );
  }
  function scroll() {
    const el = feed.current;
    if (el)
      bottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
  }
  return { removed, history, offline, send, feed, scroll, older, loadingOlder };
}
