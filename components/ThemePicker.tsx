'use client';

import { useEffect, useState } from 'react';

const storageKey = 'hb-dashboard-theme';
type Mode = 'auto' | 'light' | 'dark';

export function ThemePicker({
  label,
  light,
  dark,
}: {
  label: string;
  light: string;
  dark: string;
}) {
  const [mode, setMode] = useState<Mode | null>(null);

  useEffect(() => {
    function sync() {
      let value = null;
      try {
        value = localStorage.getItem(storageKey);
      } catch {
        // Storage may be blocked in private browsing.
      }
      setMode(value === 'dark' || value === 'light' ? value : 'auto');
    }
    sync();
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  useEffect(() => {
    if (!mode) return;
    const system = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      document.documentElement.dataset.theme =
        mode === 'auto' ? (system.matches ? 'dark' : 'light') : mode;
    };
    apply();
    if (mode !== 'auto') return;
    system.addEventListener('change', apply);
    return () => system.removeEventListener('change', apply);
  }, [mode]);

  function choose(value: Mode) {
    setMode(value);
    try {
      localStorage.setItem(storageKey, value);
    } catch {
      // The selection still applies for this session.
    }
  }

  return (
    <label className="theme-picker">
      {label}
      <select
        value={mode ?? 'auto'}
        onChange={(event) => choose(event.target.value as Mode)}
      >
        <option value="auto">Auto</option>
        <option value="light">{light}</option>
        <option value="dark">{dark}</option>
      </select>
    </label>
  );
}
