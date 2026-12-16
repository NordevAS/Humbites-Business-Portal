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
  const drag = useRef<{ id: number; y: number; top: number } | null>(null);
  const moved = useRef(false);
  useLayoutEffect(() => {
    const list = wheel.current!;
    const row = list.children[0].clientHeight;
    list.scrollTop = initial.current * row;

    // A light gesture moves one row. Require more travel for repeated steps
    // so the momentum at the end of a trackpad gesture rarely changes the value.
    let previous = -Infinity;
    let lastStep = -Infinity;
    let direction = 0;
    let distance = 0;
    function scroll(event: WheelEvent) {
      if (event.ctrlKey || !event.deltaY) return;
      event.preventDefault();
      if (drag.current) return;
      const sign = Math.sign(event.deltaY);
      if (event.timeStamp - previous > 140 || sign !== direction) {
        distance = 0;
        lastStep = -Infinity;
      }
      previous = event.timeStamp;
      direction = sign;
      if (previous - lastStep < 100) return;
      const delta = event.deltaMode === 0 ? Math.abs(event.deltaY) : 100;
      distance += Math.min(delta, 100);
      if (distance < (lastStep === -Infinity ? 12 : 100)) return;
      list.scrollTop = (Math.round(list.scrollTop / row) + sign) * row;
      lastStep = previous;
      distance = 0;
    }
    list.addEventListener('wheel', scroll, { passive: false });
    return () => list.removeEventListener('wheel', scroll);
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
        onPointerDown={(event) => {
          if (!event.isPrimary || event.button !== 0) return;
          moved.current = false;
          // Touchscreens already support momentum scrolling and snapping.
          if (event.pointerType !== 'mouse' || !max) return;
          const list = event.currentTarget;
          drag.current = {
            id: event.pointerId,
            y: event.clientY,
            top: list.scrollTop,
          };
          // Capture on the row so a stationary click still selects that row.
          (event.target as Element).setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          const start = drag.current;
          if (!start || start.id !== event.pointerId) return;
          const distance = start.y - event.clientY;
          if (!moved.current && Math.abs(distance) < 4) return;
          moved.current = true;
          const list = event.currentTarget;
          list.dataset.dragging = 'true';
          list.scrollTop = start.top + distance;
        }}
        onLostPointerCapture={(event) => {
          if (drag.current?.id !== event.pointerId) return;
          drag.current = null;
          if (!moved.current) return;
          const list = event.currentTarget;
          const nearest = Math.round(
            list.scrollTop / list.children[0].clientHeight,
          );
          delete list.dataset.dragging;
          select(nearest);
        }}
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
            onClick={() => {
              if (!moved.current) select(index);
            }}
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
