'use client';

import type { LucideIcon } from 'lucide-react';
import { Select } from 'radix-ui';
import { Icon } from './Icon';

type PreferencePickerProps<T extends string> = {
  label: string;
  icon: LucideIcon;
  value: T;
  options: { value: T; label: string; lang?: string; icon?: LucideIcon }[];
  onChange: (value: T) => void;
};

export function PreferencePicker<T extends string>({
  label,
  icon: PickerIcon,
  value,
  options,
  onChange,
}: PreferencePickerProps<T>) {
  const current = options.find((option) => option.value === value);
  return (
    <Select.Root
      value={value}
      onValueChange={(next) => {
        const option = options.find((item) => item.value === next);
        if (option) onChange(option.value);
      }}
    >
      <Select.Trigger
        className="portal-language"
        aria-label={`${label}: ${current?.label}`}
      >
        {current?.icon ? (
          <current.icon size={18} aria-hidden="true" />
        ) : (
          <PickerIcon size={18} aria-hidden="true" />
        )}
        <span>{current?.label}</span>
        <Icon name="chevron" size={14} />
      </Select.Trigger>
      <Select.Portal>
        <Select.Content
          className="portal-language-menu"
          position="popper"
          align="end"
          sideOffset={8}
          collisionPadding={8}
          aria-label={label}
        >
          <Select.Viewport>
            {options.map((option) => (
              <Select.Item
                key={option.value}
                value={option.value}
                lang={option.lang}
                className={
                  option.icon
                    ? 'portal-language-option theme-option'
                    : 'portal-language-option'
                }
              >
                <Select.ItemText>
                  {option.icon && <option.icon size={18} aria-hidden="true" />}
                  <span>{option.label}</span>
                </Select.ItemText>
                <Select.ItemIndicator>
                  <Icon name="check" size={16} />
                </Select.ItemIndicator>
              </Select.Item>
            ))}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}
