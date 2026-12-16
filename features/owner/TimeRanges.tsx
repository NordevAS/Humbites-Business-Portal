'use client';
import { usePortalLanguage } from '@/features/owner/i18n/Language';
import { Icon } from '@/components/Icon';
import type { OpeningInterval } from '@/lib/booking/types';
import { clockInput, parseClock } from './schedule-helpers';
/** Controlled local-time inputs. End minutes above 1440 explicitly mean the next day. */
export function TimeRanges({
  value,
  label,
  onChange,
  onRemove,
  disabled,
  errorFor,
}: {
  value: OpeningInterval[];
  label: string;
  onChange: (rows: OpeningInterval[]) => void;
  onRemove: (index: number) => void;
  disabled: boolean;
  errorFor?: (
    index: number,
    field: 'startMinute' | 'endMinute',
  ) => string | undefined;
}) {
  const { translate } = usePortalLanguage();
  const update = (index: number, row: OpeningInterval) =>
    onChange(value.map((item, i) => (i === index ? row : item)));
  return (
    <div className="schedule-ranges">
      {value.map((row, index) => (
        <div className="schedule-range" key={index}>
          <label>
            <span>{translate('Fra')}</span>
            <input
              type="time"
              required
              disabled={disabled}
              aria-label={translate('{0}, tidsrom {1}, fra', label, index + 1)}
              aria-invalid={!!errorFor?.(index, 'startMinute')}
              value={clockInput(row.startMinute)}
              onChange={(e) =>
                update(index, {
                  ...row,
                  startMinute: parseClock(e.target.value),
                })
              }
            />
            <small className="schedule-field-warning" aria-live="polite">
              {errorFor?.(index, 'startMinute') ?? ''}
            </small>
          </label>
          <span className="schedule-range-dash" aria-hidden="true">
            –
          </span>
          <label>
            <span>{translate('Til')}</span>
            <input
              type="time"
              required
              disabled={disabled}
              aria-label={translate('{0}, tidsrom {1}, til', label, index + 1)}
              aria-invalid={!!errorFor?.(index, 'endMinute')}
              value={clockInput(row.endMinute)}
              onChange={(e) => {
                const minute = parseClock(e.target.value);
                update(index, {
                  ...row,
                  endMinute:
                    minute < 0
                      ? -1
                      : minute + (row.endMinute >= 1440 ? 1440 : 0),
                });
              }}
            />
            <small className="schedule-field-warning" aria-live="polite">
              {errorFor?.(index, 'endMinute') ?? ''}
            </small>
          </label>
          <label className="schedule-checkbox">
            <input
              type="checkbox"
              disabled={disabled || row.endMinute < 0}
              checked={row.endMinute >= 1440}
              onChange={(e) =>
                update(index, {
                  ...row,
                  endMinute:
                    (row.endMinute % 1440) + (e.target.checked ? 1440 : 0),
                })
              }
            />
            <span>{translate('Slutter neste dag')}</span>
          </label>
          <button
            data-tone="danger"
            type="button"
            disabled={disabled}
            className="schedule-remove"
            aria-label={translate(
              'Fjern tidsrom {0} for {1}',
              index + 1,
              label,
            )}
            onClick={() => onRemove(index)}
          >
            <Icon name="close" size={17} />
          </button>
        </div>
      ))}
      <button
        data-tone="secondary"
        type="button"
        className="schedule-add"
        disabled={disabled || value.length >= 10}
        onClick={() =>
          onChange([...value, { startMinute: 660, endMinute: 1200 }])
        }
      >
        {translate('+ Legg til tidsrom')}
      </button>
    </div>
  );
}
