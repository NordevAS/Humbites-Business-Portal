'use client';

import { useEffect, useState } from 'react';
import { Moon, Sun, SunMoon } from 'lucide-react';
import { PreferencePicker } from './PreferencePicker';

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
    <PreferencePicker
      label={label}
      icon={SunMoon}
      value={mode ?? 'auto'}
      options={[
        { value: 'auto', label: 'Auto', icon: SunMoon },
        { value: 'light', label: light, icon: Sun },
        { value: 'dark', label: dark, icon: Moon },
      ]}
      onChange={choose}
    />
  );
}
