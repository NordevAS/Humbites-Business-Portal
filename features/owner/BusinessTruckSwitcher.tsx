import { usePortalLanguage } from '@/features/owner/i18n/Language';
import { ArrowLeft, Building2, Check, ChevronDown, Truck } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

type Choice = {
  label: string;
  detail?: string;
  current: boolean;
  select: () => void;
};

type Picker = {
  label: string;
  backLabel: string;
  back: () => void;
  choices: Choice[];
  icon: typeof Truck;
};

export function BusinessTruckSwitcher({
  business,
  truck,
  disabled,
}: {
  business: Omit<Picker, 'label' | 'backLabel' | 'icon'>;
  truck: Omit<Picker, 'label' | 'backLabel' | 'icon'>;
  disabled: boolean;
}) {
  const { translate } = usePortalLanguage();
  const [open, setOpen] = useState<string>();
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    function outside(event: PointerEvent) {
      if (event.target instanceof Node && !root.current?.contains(event.target))
        setOpen(undefined);
    }
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);
  const pickers: Picker[] = [
    {
      ...business,
      label: 'Bedrift',
      backLabel: 'Alle bedrifter',
      icon: Building2,
    },
    { ...truck, label: 'Matvogn', backLabel: 'Alle matvogner', icon: Truck },
  ];
  return (
    <div className="owner-context" ref={root}>
      {pickers.map(({ label, backLabel, back, choices, icon: Icon }) => {
        const expanded = open === label;
        const current = choices.find((item) => item.current);
        function choose(action: () => void) {
          setOpen(undefined);
          action();
        }
        return (
          <div
            key={label}
            className="owner-picker"
            onBlur={(event) => {
              if (
                event.relatedTarget &&
                !event.currentTarget.contains(event.relatedTarget)
              )
                setOpen(undefined);
            }}
            onKeyDown={(event) => {
              if (expanded && event.key === 'Escape') {
                setOpen(undefined);
                event.currentTarget.querySelector('button')?.focus();
              }
            }}
          >
            <button
              type="button"
              disabled={disabled}
              aria-expanded={expanded}
              onClick={() => setOpen(expanded ? undefined : label)}
            >
              <Icon size={18} aria-hidden="true" />
              <span>
                <small>{translate(label)}</small>
                {current?.label}
              </span>
              <ChevronDown size={16} aria-hidden="true" />
            </button>
            {expanded && (
              <div className="owner-picker-list">
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => choose(back)}
                >
                  <ArrowLeft size={16} aria-hidden="true" />
                  {translate(backLabel)}
                </button>
                {choices.map((item, index) => (
                  <button
                    type="button"
                    key={index}
                    disabled={disabled || item.current}
                    aria-current={item.current || undefined}
                    onClick={() => choose(item.select)}
                  >
                    <span>
                      {item.label}
                      {item.detail && <small>{item.detail}</small>}
                    </span>
                    {item.current && <Check size={16} aria-hidden="true" />}
                  </button>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
