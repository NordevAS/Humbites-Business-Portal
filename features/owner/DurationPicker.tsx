'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import styles from './DurationPicker.module.css';

function Wheel({
  label,
  value,
  max,
  onChange,
}: {
  label: string;
  value: number;
  max: number;
  onChange: (value: number) => void;
}) {
  const wheel = useRef<HTMLDivElement>(null);
  const initial = useRef(value);
  useLayoutEffect(() => {
    const list = wheel.current!;
    list.scrollTop = initial.current * list.children[0].clientHeight;
  }, []);

  function select(next: number) {
    const list = wheel.current!;
    const clamped = Math.max(0, Math.min(max, next));
    list.scrollTop = clamped * list.children[0].clientHeight;
    onChange(clamped);
  }

  return (
    <div>
      <div className={styles.unit}>{label}</div>
      <div
        ref={wheel}
        className={styles.wheel}
        role="spinbutton"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={value}
        onKeyDown={(event) => {
          const keys: Record<string, number> = {
            ArrowUp: value + 1,
            ArrowDown: value - 1,
            PageUp: value + 5,
            PageDown: value - 5,
            Home: 0,
            End: max,
          };
          if (Object.hasOwn(keys, event.key)) {
            event.preventDefault();
            select(keys[event.key]);
          }
        }}
        onScroll={({ currentTarget: list }) => {
          const next = Math.round(
            list.scrollTop / list.children[0].clientHeight,
          );
          if (next !== value) onChange(Math.max(0, Math.min(max, next)));
        }}
      >
        {Array.from({ length: max + 1 }, (_, index) => (
          <div
            key={index}
            aria-hidden
            data-selected={index === value}
            onClick={() => select(index)}
          >
            {String(index).padStart(2, '0')}
          </div>
        ))}
      </div>
    </div>
  );
}

export function DurationPicker({
  id,
  label,
  minutes,
  onChange,
}: {
  id: string;
  label: string;
  minutes: number;
  onChange: (minutes: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(minutes);
  const hours = Math.floor(draft / 60);
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next) setDraft(minutes);
        setOpen(next);
      }}
    >
      <PopoverTrigger
        type="button"
        id={id}
        className={styles.trigger}
        aria-label={`${label}, ${Math.floor(minutes / 60)} timer og ${minutes % 60} minutter`}
      >
        {Math.floor(minutes / 60)} t {minutes % 60} min
        <ChevronDown size={17} aria-hidden />
      </PopoverTrigger>
      <PopoverContent
        className={styles.panel}
        aria-label={label}
        data-owner-duration=""
        collisionPadding={12}
        sideOffset={6}
      >
        <strong>{label}</strong>
        <div className={styles.columns}>
          <Wheel
            label="Timer"
            value={hours}
            max={24}
            onChange={(hour) =>
              setDraft((current) => Math.min(1440, hour * 60 + (current % 60)))
            }
          />
          <Wheel
            key={hours === 24 ? 'full' : 'minutes'}
            label="Minutter"
            value={draft % 60}
            max={hours === 24 ? 0 : 59}
            onChange={(minute) =>
              setDraft((current) => Math.floor(current / 60) * 60 + minute)
            }
          />
        </div>
        <div className={styles.actions}>
          <button type="button" onClick={() => setOpen(false)}>
            Avbryt
          </button>
          <button
            type="button"
            onClick={() => {
              onChange(draft);
              setOpen(false);
            }}
          >
            Ferdig
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
