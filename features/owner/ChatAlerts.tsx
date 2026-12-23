'use client';
import { useEffect, useState } from 'react';
import { Settings } from 'lucide-react';
import { Popover } from 'radix-ui';
import { post } from '@/lib/booking/client';

type Session = { ticket?: string; url?: string; key?: string };
export type Update = {
  thread: number;
  truck: number;
  sender: 'guest' | 'seller';
  messageId?: number;
};
let audio: AudioContext | undefined;
function unlock() {
  if (!window.AudioContext) return;
  audio ??= new AudioContext();
  void audio.resume().catch(() => {});
}
function chime() {
  if (!audio || audio.state !== 'running') return;
  const oscillator = audio.createOscillator(),
    volume = audio.createGain();
  oscillator.frequency.value = 740;
  volume.gain.setValueAtTime(0.07, audio.currentTime);
  volume.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.3);
  oscillator.connect(volume).connect(audio.destination);
  oscillator.start();
  oscillator.stop(audio.currentTime + 0.32);
}
export function refreshChat() {
  window.dispatchEvent(new Event('chat-refresh'));
}

export function useLive(path: string, incoming: Update['sender']) {
  const [event, setEvent] = useState<Update>();
  useEffect(() => {
    let active = true,
      socket: WebSocket | undefined,
      timer: number | undefined,
      connecting = false;
    let delay = 1500;
    let retryReady = false;
    const retry = () => {
      if (!active) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(connect, delay);
      delay = Math.min(30000, delay * 2);
    };
    async function connect() {
      if (!active || socket) return;
      if (connecting) {
        retryReady = true;
        return;
      }
      connecting = true;
      try {
        const { ticket, url } = await post<Session>(path + '/notifications', {
          action: 'connect',
        });
        if (!active || !ticket || !url) return;
        socket = new WebSocket(url);
        const current = socket;
        current.onopen = () => current.send(ticket);
        current.onmessage = ({ data }) => {
          if (!active) return;
          delay = 1500;
          const update: Update & { bookingChanged?: boolean } =
            JSON.parse(data);
          // An empty acknowledgement also catches changes missed while offline.
          if (update.bookingChanged || !Object.keys(update).length) {
            window.dispatchEvent(
              new CustomEvent('booking-refresh', {
                detail: { path, truck: update.truck },
              }),
            );
            if (update.bookingChanged) return;
          }
          refreshChat();
          if (
            update.messageId &&
            update.sender === incoming &&
            !document.hidden
          ) {
            setEvent(update);
            if (localStorage.getItem('chat-sound') === 'on') chime();
          }
        };
        current.onclose = () => {
          socket = undefined;
          retry();
        };
      } catch {
        retry();
      } finally {
        connecting = false;
        if (retryReady) {
          retryReady = false;
          void connect();
        }
      }
    }
    const arm = () => {
      if (localStorage.getItem('chat-sound') === 'on') unlock();
    };
    window.addEventListener('pointerdown', arm);
    window.addEventListener('chat-ready', connect);
    void connect();
    return () => {
      active = false;
      window.clearTimeout(timer);
      socket?.close();
      window.removeEventListener('chat-ready', connect);
      window.removeEventListener('pointerdown', arm);
    };
  }, [path, incoming]);
  useEffect(() => {
    if (!event) return;
    const timer = setTimeout(() => setEvent(undefined), 7000);
    return () => clearTimeout(timer);
  }, [event]);
  return event;
}

export function ChatAlerts({
  path,
  destination,
  english = false,
}: {
  path: string;
  destination: string;
  english?: boolean;
}) {
  const [sound, setSound] = useState(false);
  const [push, setPush] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const storage = 'chat-push:business:' + path.split('/')[2];
  useEffect(() => {
    setSound(localStorage.getItem('chat-sound') === 'on');
    setPush(
      Number(localStorage.getItem(storage)) > Date.now() &&
        'Notification' in window &&
        Notification.permission === 'granted',
    );
  }, [storage]);
  async function toggle() {
    setBusy(true);
    setError('');
    try {
      if (
        !('serviceWorker' in navigator) ||
        !('PushManager' in window) ||
        !('Notification' in window)
      )
        throw new Error();
      if (!push && (await Notification.requestPermission()) !== 'granted') {
        setError(
          english
            ? 'Allow notifications in your browser.'
            : 'Tillat varsler i nettleseren.',
        );
        return;
      }
      await navigator.serviceWorker.register('/chat-worker.js');
      const registration = await navigator.serviceWorker.ready;
      let subscription = await registration.pushManager.getSubscription();
      if (!push) {
        const { key } = await post<Session>(path + '/notifications', {
          action: 'connect',
        });
        if (!key) throw new Error();
        subscription ??= await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: key,
        });
        await post(path + '/notifications', {
          action: 'enable',
          subscription,
          path: destination,
        });
        localStorage.setItem(storage, String(Date.now() + 30 * 86400000));
      } else {
        if (subscription)
          await post(path + '/notifications', {
            action: 'disable',
            subscription,
          });
        localStorage.removeItem(storage);
      }
      setPush(!push);
    } catch {
      setError(
        english
          ? 'Browser notifications unavailable.'
          : 'Nettleservarsler er ikke tilgjengelige.',
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <Popover.Root>
      <Popover.Trigger
        className="chat-settings"
        aria-label={
          english ? 'Notification settings' : 'Varslingsinnstillinger'
        }
        title={english ? 'Settings' : 'Innstillinger'}
      >
        <Settings size={18} aria-hidden="true" />
        <span>{english ? 'Settings' : 'Innstillinger'}</span>
      </Popover.Trigger>
      <Popover.Content
        align="end"
        sideOffset={8}
        collisionPadding={12}
        className="chat-alerts"
        aria-label={english ? 'Notifications' : 'Varsler'}
      >
        <strong>{english ? 'Notifications' : 'Varsler'}</strong>
        <label>
          <input
            type="checkbox"
            checked={sound}
            onChange={() => {
              if (!sound) {
                unlock();
                chime();
              }
              localStorage.setItem('chat-sound', sound ? 'off' : 'on');
              setSound(!sound);
            }}
          />
          {english ? 'Sound' : 'Lyd'}
        </label>
        <label>
          <input
            type="checkbox"
            checked={push}
            disabled={busy}
            onChange={toggle}
          />
          {english ? 'Browser notifications' : 'Nettleservarsler'}
        </label>
        {error && <small role="alert">{error}</small>}
      </Popover.Content>
    </Popover.Root>
  );
}
