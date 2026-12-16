const key = 'humbites.pending-invitation';
const event = 'humbites-invitation';
let fallback: string | null = null;

export function linkToken(hash: string) {
  return /^#invitation=([a-f0-9]{32})$/.exec(hash)?.[1] ?? null;
}

export function pendingInvitation() {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return fallback;
  }
}

export function saveInvitation(token: string | null) {
  fallback = token;
  try {
    if (token) sessionStorage.setItem(key, token);
    else sessionStorage.removeItem(key);
  } catch {
    // Keep the token in memory when tab storage is disabled.
  }
  window.dispatchEvent(new Event(event));
}

export function captureInvitation() {
  const { hash, pathname, search } = window.location;
  if (!hash.startsWith('#invitation=')) return;
  saveInvitation(linkToken(hash));
  window.history.replaceState(window.history.state, '', pathname + search);
}

export function watchInvitation(notify: () => void) {
  window.addEventListener(event, notify);
  return () => window.removeEventListener(event, notify);
}
