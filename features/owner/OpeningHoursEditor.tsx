'use client';
import { usePortalLanguage } from '@/features/owner/i18n/Language';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '@/components/Icon';
import { useConfirmation } from '@/components/ConfirmationProvider';
import { api, errorMessage } from '@/lib/booking/client';
import type {
  DateOverride,
  OpeningInterval,
  ScheduleInput,
  SchedulePreview,
  Settings,
} from '@/lib/booking/types';
import {
  addCalendarDays,
  normalizeSchedule,
  osloTime,
  scheduleSchema,
} from '@/lib/showcase/schedule';
import {
  addHolidayClosures,
  clockLabel,
  dayIntervals,
  dayMode,
  displayDate,
  emptySchedule,
  intervalLabel as formatInterval,
  monthShift,
  norwegianHolidays,
  replaceDays,
  weekDays,
} from './schedule-helpers';
import './opening-hours.css';
import { TimeRanges } from './TimeRanges';

type Props = {
  path: string;
  initial: Settings | null;
  onSaved: () => void;
  onDirtyChange?: (dirty: boolean) => void;
  onBusyChange?: (busy: boolean) => void;
};
const defaultHours = [{ startMinute: 660, endMinute: 1200 }];
const sourceLabels = {
  weekly: 'Fast ukeplan',
  override: 'Eget datounntak',
  vacation: 'Stengt periode',
  'closed-date': 'Stengt dato',
};
const keyOf = (schedule: ScheduleInput) => JSON.stringify(schedule);

export function OpeningHoursEditor({
  path,
  initial,
  onSaved,
  onDirtyChange,
  onBusyChange,
}: Props) {
  const { translate, locale } = usePortalLanguage();
  const intervalLabel = (row: OpeningInterval) =>
    formatInterval(row, translate('neste dag'));
  const confirm = useConfirmation();
  const incoming = keyOf(initial ? normalizeSchedule(initial) : emptySchedule);
  const [draft, setDraft] = useState<ScheduleInput>(() => JSON.parse(incoming));
  const [baseline, setBaseline] = useState(incoming);
  // Keep incoming snapshots separate so background refreshes do not erase a dirty draft.
  const incomingSeen = useRef(incoming);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const editorRef = useRef<HTMLElement>(null);
  const today = osloTime(new Date()).date;
  const [month, setMonth] = useState(today.slice(0, 7));
  const [selectedDate, setSelectedDate] = useState(today);
  const [preview, setPreview] = useState<{
    key: string;
    value: SchedulePreview;
  } | null>(null);
  const [previewError, setPreviewError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [copySource, setCopySource] = useState(1);
  const [copyTarget, setCopyTarget] = useState('weekdays');
  const [preset, setPreset] = useState('weekdays');
  const [dateToAdd, setDateToAdd] = useState(today);
  const [holidayYear, setHolidayYear] = useState(Number(today.slice(0, 4)));
  const [holidaySelection, setHolidaySelection] = useState<string[]>([]);
  const errorRef = useRef<HTMLDivElement>(null);
  const callbacks = useRef({ onDirtyChange, onBusyChange });
  callbacks.current = { onDirtyChange, onBusyChange };
  const dirty = keyOf(draft) !== baseline;
  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);
  useEffect(() => {
    onBusyChange?.(busy);
  }, [busy, onBusyChange]);
  useEffect(
    () => () => {
      callbacks.current.onDirtyChange?.(false);
      callbacks.current.onBusyChange?.(false);
    },
    [],
  );
  useEffect(() => {
    if (incomingSeen.current !== incoming) {
      incomingSeen.current = incoming;
      if (!dirty) {
        setDraft(JSON.parse(incoming));
        setBaseline(incoming);
      }
    }
  }, [incoming, dirty]);
  const validation = useMemo(() => scheduleSchema.safeParse(draft), [draft]);
  // Only display responses for this exact month and draft; older responses are stale.
  const previewKey = validation.success
    ? `${month}:${keyOf(validation.data)}:${refresh}`
    : '';
  const previewPath = path.replace(/\/booking-settings$/, '/schedule-preview');
  useEffect(() => {
    setRefresh((value) => value + 1);
  }, [initial]);
  useEffect(() => {
    setPreviewError('');
    if (!validation.success) return;
    const controller = new AbortController();
    let active = true;
    const timer = setTimeout(() => {
      void api<{ data: SchedulePreview }>(previewPath, {
        method: 'POST',
        body: JSON.stringify({ month, schedule: validation.data }),
        signal: controller.signal,
      })
        .then((result) => {
          if (active) setPreview({ key: previewKey, value: result.data });
        })
        .catch((cause) => {
          if (active) setPreviewError(errorMessage(cause));
        });
    }, 300);
    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
    // The serialized key includes every validated schedule field.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewKey, previewPath]);
  const currentPreview = preview?.key === previewKey ? preview.value : null;
  const [calendarYear, calendarMonth] = month.split('-').map(Number);
  const daysInMonth = new Date(calendarYear, calendarMonth, 0).getDate();
  const calendarLeadingDays =
    (new Date(calendarYear, calendarMonth - 1, 1).getDay() + 6) % 7;
  const calendarData =
    currentPreview ??
    (preview?.value?.days[0]?.date.startsWith(`${month}-`)
      ? preview.value
      : null);
  const selectedDay = calendarData?.days.find(
    (day) => day.date === selectedDate,
  );
  const holidays = useMemo(() => norwegianHolidays(holidayYear), [holidayYear]);
  const existingDates = new Set([
    ...draft.closedDates,
    ...draft.dateOverrides.map((row) => row.date),
  ]);
  const chosenHolidays = holidays.filter(
    (row) =>
      holidaySelection.includes(row.date) && !existingDates.has(row.date),
  );
  function change(update: (schedule: ScheduleInput) => ScheduleInput) {
    setDraft((current) => update(current));
    setNotice('');
    setError('');
  }
  async function approve(
    title: string,
    message: string,
    confirmLabel = 'Ja, bruk endringen',
    tone: 'danger' | 'warning' = 'warning',
  ) {
    return confirm({ title, message, confirmLabel, tone });
  }
  async function removeRange(
    rows: OpeningInterval[],
    index: number,
    apply: (rows: OpeningInterval[]) => void,
  ) {
    if (
      await approve(
        'Fjerne dette tidsrommet?',
        translate(
          'Tidsrommet {0} fjernes fra utkastet. Du må lagre for å endre tilgjengeligheten.',
          intervalLabel(rows[index]),
        ),
        'Ja, fjern tidsrommet',
        'danger',
      )
    )
      apply(rows.filter((_, i) => i !== index));
  }
  async function changeDayMode(day: number, mode: string) {
    const current = dayIntervals(draft.openingHours, day),
      next =
        mode === 'closed'
          ? []
          : mode === 'all-day'
            ? [{ startMinute: 0, endMinute: 1440 }]
            : defaultHours;
    if (
      current.length &&
      !(await approve(
        'Erstatte tidene denne dagen?',
        translate(
          '{0} endres til {1}. Dagens tidsrom erstattes i utkastet.',
          translate(weekDays.find((row) => row.id === day)!.name),
          mode === 'closed'
            ? translate('stengt')
            : mode === 'all-day'
              ? translate('døgnåpent')
              : translate('åpent med egne tider'),
        ),
      ))
    )
      return;
    change((state) => ({
      ...state,
      openingHours: replaceDays(state.openingHours, [day], next),
    }));
  }
  async function copyDay() {
    const targets =
      copyTarget === 'all'
        ? weekDays.map((row) => row.id)
        : copyTarget === 'weekdays'
          ? [1, 2, 3, 4, 5]
          : [Number(copyTarget)];
    if (
      !(await approve(
        'Kopiere åpningstidene?',
        translate(
          'Tidene fra {0} erstatter {1}. Datounntak og ferieperioder beholdes.',
          translate(
            weekDays.find((row) => row.id === copySource)!.name,
          ).toLowerCase(),
          copyTarget === 'all'
            ? translate('hele uken')
            : copyTarget === 'weekdays'
              ? translate('mandag til fredag')
              : translate(
                  weekDays.find((row) => row.id === Number(copyTarget))!.name,
                ).toLowerCase(),
        ),
        'Ja, kopier tidene',
      ))
    )
      return;
    change((state) => ({
      ...state,
      openingHours: replaceDays(
        state.openingHours,
        targets,
        dayIntervals(state.openingHours, copySource),
      ),
    }));
  }
  async function applyPreset() {
    if (
      !(await approve(
        'Erstatte den faste ukeplanen?',
        `Hele ukeplanen erstattes med valgt forslag. Datounntak og ferieperioder beholdes. Endringen lagres først når du trykker «Lagre åpningstider».`,
        'Ja, bruk ukeplanen',
      ))
    )
      return;
    const days =
      preset === 'weekdays'
        ? [1, 2, 3, 4, 5]
        : preset === 'weekend'
          ? [6, 0]
          : weekDays.map((row) => row.id);
    change((state) => ({
      ...state,
      openingHours:
        preset === 'closed'
          ? []
          : replaceDays(
              [],
              days,
              preset === 'always'
                ? [{ startMinute: 0, endMinute: 1440 }]
                : preset === 'weekend'
                  ? [{ startMinute: 720, endMinute: 1320 }]
                  : defaultHours,
            ),
    }));
  }
  function goMonth(next: string) {
    setMonth(next);
    setSelectedDate(next === today.slice(0, 7) ? today : `${next}-01`);
  }
  function addDate(date: string) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setError('Velg datoen du vil tilpasse.');
      return;
    }
    const existing = draft.dateOverrides.findIndex((row) => row.date === date);
    if (existing < 0) {
      if (draft.dateOverrides.length >= 366) {
        setError('Du kan ha høyst 366 datounntak.');
        return;
      }
      change((state) => ({
        ...state,
        dateOverrides: [
          ...state.dateOverrides,
          { date, closed: true, intervals: [], label: '' },
        ],
      }));
    }
    setTimeout(() => {
      const section = document.getElementById(
        `schedule-exception-${existing < 0 ? draft.dateOverrides.length : existing}`,
      );
      const group = document.getElementById('schedule-exceptions');
      if (group instanceof HTMLDetailsElement) group.open = true;
      if (section instanceof HTMLDetailsElement) section.open = true;
      section?.querySelector<HTMLInputElement>('input')?.focus();
    }, 0);
  }
  function updateDate(index: number, patch: Partial<DateOverride>) {
    change((state) => ({
      ...state,
      dateOverrides: state.dateOverrides.map((row, i) =>
        i === index ? { ...row, ...patch } : row,
      ),
    }));
  }
  async function setDateMode(index: number, mode: string) {
    const row = draft.dateOverrides[index];
    if (
      row.intervals.length &&
      !(await approve(
        'Erstatte tidene for datoen?',
        translate('Åpningstidene for {0} erstattes i utkastet.', row.date),
      ))
    )
      return;
    updateDate(index, {
      closed: mode === 'closed',
      intervals:
        mode === 'closed'
          ? []
          : mode === 'all-day'
            ? [{ startMinute: 0, endMinute: 1440 }]
            : defaultHours,
    });
  }
  async function removeDate(index: number) {
    if (
      await approve(
        'Fjerne datounntaket?',
        translate(
          'Den faste ukeplanen gjelder igjen for {0}, med mindre en stengt periode eller tidligere stengt dato gjelder.',
          draft.dateOverrides[index].date,
        ),
        'Ja, fjern unntaket',
        'danger',
      )
    )
      change((state) => ({
        ...state,
        dateOverrides: state.dateOverrides.filter((_, i) => i !== index),
      }));
  }
  async function addHolidays() {
    if (draft.dateOverrides.length + chosenHolidays.length > 366) {
      setError('Det er ikke plass til flere datounntak. Fjern noen først.');
      return;
    }
    if (
      !chosenHolidays.length ||
      !(await approve(
        'Legge til valgte fridager?',
        translate(
          '{0} valgte datoer legges til som stengt i utkastet. Eksisterende datounntak beholdes. Du bestemmer selv hvilke dager trucken skal være åpen.',
          chosenHolidays.length,
        ),
        'Ja, legg til som stengt',
      ))
    )
      return;
    change((state) => addHolidayClosures(state, chosenHolidays));
    setHolidaySelection([]);
    setNotice(
      'Valgte datoer er lagt til i utkastet. Lagre åpningstidene for å ta dem i bruk.',
    );
  }
  async function discard() {
    if (
      await approve(
        'Forkaste ulagrede endringer?',
        'Åpningstider, unntak og perioder går tilbake til sist lagrede verdier.',
        'Ja, forkast endringene',
        'danger',
      )
    ) {
      setDraft(JSON.parse(incoming));
      setBaseline(incoming);
      setError('');
      setNotice('Utkastet er forkastet.');
    }
  }
  async function save() {
    if (busy) return;
    if (!validation.success) {
      setError('Rett opp punktene under før du lagrer.');
      errorRef.current?.focus();
      return;
    }
    if (
      incoming !== baseline &&
      !(await approve(
        'Erstatte en nyere ukeplan?',
        'Lagrede åpningstider ble oppdatert mens du redigerte. Dette utkastet vil erstatte dem. Pris- og kapasitetsinnstillinger beholdes.',
        'Ja, lagre mitt utkast',
      ))
    )
      return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const result = await api<{ data: Settings }>(path + '/schedule', {
        method: 'PUT',
        body: JSON.stringify(validation.data),
      });
      const normalized = normalizeSchedule(result.data);
      setDraft(normalized);
      setBaseline(keyOf(normalized));
      editorRef.current
        ?.querySelectorAll<HTMLDetailsElement>(
          'details[open]:not(.schedule-disclosure):not(.schedule-day-detail)',
        )
        .forEach((details) => {
          details.open = false;
        });
      setNotice(
        'Åpningstidene er lagret. Nye søk og forespørsler bruker den oppdaterte planen.',
      );
      setRefresh((value) => value + 1);
      onSaved();
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  }
  const issues = validation.success
    ? []
    : validation.error.issues.map((issue) => {
        const section = issue.path[0],
          index = Number(issue.path[1]);
        if (section === 'maxBookingsPerDay')
          return 'Oppgi et positivt heltall for bestillinger per dag.';
        if (section === 'maxDurationHours')
          return 'Oppgi et helt antall timer fra 1 til 24.';
        const prefix =
          section === 'openingHours'
            ? (weekDays.find(
                (row) => row.id === draft.openingHours[index]?.weekday,
              )?.name ?? 'Ukeplan')
            : section === 'dateOverrides'
              ? translate('Datounntak {0}', index + 1)
              : section === 'vacationRanges'
                ? translate('Periode {0}', index + 1)
                : section === 'minimumNoticeHours'
                  ? 'Minste varsel'
                  : section === 'maximumAdvanceDays'
                    ? 'Bestillingshorisont'
                    : 'Stengte datoer';
        const reason = /^(Number|Expected|Required|Array)/.test(issue.message)
          ? 'Kontroller at alle verdier er gyldige og innenfor grensene.'
          : issue.message;
        return `${translate(prefix)}: ${translate(reason)}`;
      });
  const fieldWarning = (path: (string | number)[]) => {
    if (validation.success) return undefined;
    const issue = validation.error.issues.find(
      (item) =>
        item.path.length === path.length &&
        item.path.every((part, index) => path[index] === part),
    );
    if (!issue) return undefined;
    const field = issue.path.at(-1);
    return translate(
      field === 'date' || field === 'from' || field === 'to'
        ? 'Dato må være gyldig'
        : field === 'startMinute' || field === 'endMinute'
          ? 'Tid må være gyldig'
          : 'Verdien må være gyldig',
    );
  };
  const dayReservations = (date: string) =>
    (currentPreview?.reservations ?? []).filter(
      (row) =>
        osloTime(new Date(row.reservedStartsAt)).date <= date &&
        osloTime(new Date(Date.parse(row.reservedEndsAt) - 1)).date >= date,
    );
  const selectedReservations = dayReservations(selectedDate);
  const instantLabel = (instant: string) =>
    new Intl.DateTimeFormat(locale, {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Europe/Oslo',
    }).format(new Date(instant));
  const selectedConflicts =
    currentPreview?.conflicts.filter(
      (row) =>
        osloTime(new Date(row.startsAt)).date <= selectedDate &&
        osloTime(new Date(Date.parse(row.endsAt) - 1)).date >= selectedDate,
    ) ?? [];

  return (
    <section
      ref={editorRef}
      className="schedule-editor"
      aria-label={translate('Åpningstider og kalender')}
    >
      {notice && (
        <p className="service-banner" role="status">
          {translate(notice)}
        </p>
      )}
      {(error || issues.length > 0) && (
        <div
          className="service-banner error"
          role="alert"
          tabIndex={-1}
          ref={errorRef}
        >
          {error && <strong>{translate(error)}</strong>}
          {issues.length > 0 && (
            <ul>
              {[...new Set(issues)].map((message) => (
                <li key={message}>{translate(message)}</li>
              ))}
            </ul>
          )}
        </div>
      )}
      <div className="schedule-status-row">
        <div className="schedule-status-card">
          {!currentPreview && validation.success && !previewError ? (
            <div
              className="schedule-status-card-skeleton"
              aria-label={translate('Laster status')}
              aria-busy="true"
            >
              <i />
              <b />
              <span />
              <span />
            </div>
          ) : (
            <>
              <span>
                {translate('Status nå ·')}{' '}
                {dirty ? translate('Utkast') : translate('Lagret plan')}
              </span>
              <strong>
                {!validation.success ? (
                  translate('Kontroller planen')
                ) : previewError ? (
                  translate('Kunne ikke beregne')
                ) : !currentPreview ? (
                  <span
                    className="schedule-value-skeleton"
                    aria-label={translate('Laster status')}
                  />
                ) : !currentPreview.enabled ? (
                  translate('Forespørsler av')
                ) : currentPreview.now.open ? (
                  translate('Åpent nå')
                ) : (
                  translate('Stengt nå')
                )}
              </strong>
              <p>
                {currentPreview?.enabled === false
                  ? translate('Matvognen tar ikke imot nye forespørsler.')
                  : translate('Ledig kapasitet sjekkes for hver forespørsel.')}
              </p>
            </>
          )}
        </div>
        <div className="schedule-status-card schedule-next">
          {!currentPreview && validation.success && !previewError ? (
            <div
              className="schedule-status-card-skeleton"
              aria-label={translate('Laster neste åpning')}
              aria-busy="true"
            >
              <i />
              <b />
              <span />
              <span />
            </div>
          ) : (
            <>
              <span>{translate('Neste åpning')}</span>
              <strong>
                {!validation.success ? (
                  translate('Kontroller planen')
                ) : previewError ? (
                  translate('Kunne ikke beregne')
                ) : !currentPreview ? (
                  <span
                    className="schedule-value-skeleton"
                    aria-label={translate('Laster neste åpning')}
                  />
                ) : !currentPreview.enabled ? (
                  translate('Forespørsler av')
                ) : currentPreview.now.open ? (
                  translate('Du er allerede åpen')
                ) : currentPreview.nextOpening ? (
                  `${displayDate(currentPreview.nextOpening.date, { day: 'numeric', month: 'short' }, locale)} · ${clockLabel(currentPreview.nextOpening.minute)}`
                ) : (
                  translate('Ingen planlagt')
                )}
              </strong>
              <p>
                {currentPreview?.enabled === false
                  ? translate(
                      'Åpningstider vises når forespørsler er aktivert.',
                    )
                  : currentPreview &&
                      !currentPreview.nextOpening &&
                      !currentPreview.now.open
                    ? translate(
                        'Ingen åpning funnet frem til {0}.',
                        displayDate(
                          currentPreview.nextOpeningSearchThrough,
                          { day: 'numeric', month: 'long', year: 'numeric' },
                          locale,
                        ),
                      )
                    : translate('Basert på åpningstidene i kalenderen.')}
              </p>
            </>
          )}
        </div>
      </div>
      {preview?.value && (
        <p className="schedule-snapshot">
          {translate('Status oppdatert kl.')}{' '}
          {new Intl.DateTimeFormat(locale, {
            hour: '2-digit',
            minute: '2-digit',
            timeZone: 'Europe/Oslo',
          }).format(new Date(preview.value.generatedAt))}
          {translate('. Alle tider vises i norsk tid.')}
        </p>
      )}
      <div className="schedule-layout">
        <div className="schedule-main-column">
          <details className="schedule-card schedule-disclosure schedule-week">
            <summary className="schedule-section-heading schedule-disclosure-heading">
              <span className="schedule-number">01</span>
              <div>
                <h3>{translate('Faste åpningstider')}</h3>
                <p>
                  {translate(
                    'Flere serveringer samme dag? Legg til flere tidsrom.',
                  )}
                </p>
              </div>
              <Icon name="chevron" size={20} />
            </summary>
            <div className="schedule-disclosure-content">
              <div className="schedule-preset">
                <label>
                  <span>{translate('Start med et forslag')}</span>
                  <select
                    value={preset}
                    disabled={busy}
                    onChange={(e) => setPreset(e.target.value)}
                  >
                    <option value="weekdays">
                      {translate('Man–fre 11:00–20:00')}
                    </option>
                    <option value="all">
                      {translate('Alle dager 11:00–20:00')}
                    </option>
                    <option value="weekend">
                      {translate('Lør–søn 12:00–22:00')}
                    </option>
                    <option value="always">
                      {translate('Døgnåpent hele uken')}
                    </option>
                    <option value="closed">
                      {translate('Stengt hele uken')}
                    </option>
                  </select>
                </label>
                <button
                  data-tone="secondary"
                  type="button"
                  className="button button-secondary"
                  disabled={busy}
                  onClick={() => void applyPreset()}
                >
                  {translate('Bruk forslag')}
                </button>
              </div>
              <div className="schedule-days">
                {weekDays.map((day) => {
                  const rows = dayIntervals(draft.openingHours, day.id),
                    mode = dayMode(rows);
                  const apply = (intervals: OpeningInterval[]) =>
                    change((state) => ({
                      ...state,
                      openingHours: replaceDays(
                        state.openingHours,
                        [day.id],
                        intervals,
                      ),
                    }));
                  return (
                    <details
                      className={`schedule-day ${mode === 'closed' ? 'is-closed' : ''}`}
                      key={day.id}
                    >
                      <summary className="schedule-day-heading">
                        <strong>{translate(day.name)}</strong>
                        <span className="schedule-day-status">
                          {mode === 'closed'
                            ? translate('Stengt')
                            : mode === 'all-day'
                              ? translate('Døgnåpent')
                              : rows.map(intervalLabel).join(' · ')}
                        </span>
                        <Icon name="chevron" size={18} />
                      </summary>
                      <div className="schedule-day-content">
                        <label className="schedule-day-mode">
                          <span>{translate('Åpningsstatus')}</span>
                          <select
                            aria-label={translate(
                              'Åpningsstatus {0}',
                              translate(day.name).toLowerCase(),
                            )}
                            disabled={busy}
                            value={mode}
                            onChange={(e) =>
                              void changeDayMode(day.id, e.target.value)
                            }
                          >
                            <option value="closed">
                              {translate('Stengt')}
                            </option>
                            <option value="open">
                              {translate('Egne tider')}
                            </option>
                            <option value="all-day">
                              {translate('Døgnåpent')}
                            </option>
                          </select>
                        </label>
                        {mode === 'open' ? (
                          <TimeRanges
                            value={rows}
                            label={translate(day.name)}
                            disabled={busy}
                            onChange={apply}
                            onRemove={(index) =>
                              void removeRange(rows, index, apply)
                            }
                            errorFor={(range, field) => {
                              const row = rows[range];
                              const index = draft.openingHours.findIndex(
                                (item) =>
                                  item.weekday === day.id &&
                                  item.startMinute === row?.startMinute,
                              );
                              return fieldWarning([
                                'openingHours',
                                index,
                                field,
                              ]);
                            }}
                          />
                        ) : (
                          <p className="schedule-day-summary">
                            {mode === 'all-day'
                              ? '00:00–24:00'
                              : translate(
                                  'Ingen servering starter denne dagen',
                                )}
                          </p>
                        )}
                      </div>
                    </details>
                  );
                })}
              </div>
              <p className="schedule-help">
                <Icon name="info" size={17} />{' '}
                {translate(
                  'For 22:00–02:00: velg «Slutter neste dag». Stengt betyr at ingen servering starter denne ukedagen; nattåpent fra dagen før kan fortsatt gjelde.',
                )}
              </p>
              <div className="schedule-copy">
                <label>
                  <span>{translate('Kopier fra')}</span>
                  <select
                    disabled={busy}
                    value={copySource}
                    onChange={(e) => setCopySource(Number(e.target.value))}
                  >
                    {weekDays.map((day) => (
                      <option key={day.id} value={day.id}>
                        {translate(day.name)}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span>{translate('Bruk på')}</span>
                  <select
                    disabled={busy}
                    value={copyTarget}
                    onChange={(e) => setCopyTarget(e.target.value)}
                  >
                    <option value="weekdays">
                      {translate('Mandag–fredag')}
                    </option>
                    <option value="all">{translate('Hele uken')}</option>
                    {weekDays.map((day) => (
                      <option key={day.id} value={day.id}>
                        {translate(day.name)}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  data-tone="secondary"
                  type="button"
                  className="button button-secondary"
                  disabled={busy}
                  onClick={() => void copyDay()}
                >
                  {translate('Kopier tider')}
                </button>
              </div>
            </div>
          </details>

          <details
            id="schedule-exceptions"
            className="schedule-card schedule-disclosure"
          >
            <summary className="schedule-section-heading schedule-disclosure-heading">
              <span className="schedule-number">02</span>
              <div>
                <h3>{translate('Spesielle åpningstider')}</h3>
                <p>
                  {translate(
                    'Egne åpningstider eller helt stengt. Navngi gjerne dagen: festival, privat selskap eller helligdag.',
                  )}
                </p>
              </div>
              <Icon name="chevron" size={20} />
            </summary>
            <div className="schedule-disclosure-content">
              <div className="schedule-add-date">
                <label>
                  <span>{translate('Velg en dato')}</span>
                  <input
                    type="date"
                    disabled={busy}
                    value={dateToAdd}
                    onChange={(e) => setDateToAdd(e.target.value)}
                  />
                </label>
                <button
                  data-tone="secondary"
                  type="button"
                  className="button button-secondary"
                  disabled={busy || !dateToAdd}
                  onClick={() => addDate(dateToAdd)}
                >
                  {translate('Legg til / rediger dato')}
                </button>
              </div>
              {!draft.dateOverrides.length && (
                <p className="schedule-empty">
                  {translate(
                    'Ingen datounntak ennå. Den faste uken gjelder, med eventuelle stengte perioder under.',
                  )}
                </p>
              )}
              <div className="schedule-exceptions">
                {draft.dateOverrides.map((row, index) => (
                  <details
                    className="schedule-exception"
                    id={`schedule-exception-${index}`}
                    key={index}
                  >
                    <summary className="schedule-exception-summary">
                      <strong>
                        {displayDate(
                          row.date,
                          {
                            weekday: 'short',
                            day: 'numeric',
                            month: 'short',
                          },
                          locale,
                        )}
                        {row.label ? ` · ${row.label}` : ''}
                      </strong>
                      <span>
                        {row.closed
                          ? translate('Stengt')
                          : dayMode(row.intervals) === 'all-day'
                            ? translate('Døgnåpent')
                            : row.intervals.map(intervalLabel).join(' · ')}
                      </span>
                      <Icon name="chevron" size={18} />
                    </summary>
                    <div className="schedule-exception-content">
                      <div className="schedule-exception-heading">
                        <label>
                          <span>{translate('Dato')}</span>
                          <input
                            type="date"
                            required
                            disabled={busy}
                            value={row.date}
                            aria-invalid={
                              !!fieldWarning(['dateOverrides', index, 'date'])
                            }
                            onChange={(e) =>
                              updateDate(index, { date: e.target.value })
                            }
                          />
                          <small
                            className="schedule-field-warning"
                            aria-live="polite"
                          >
                            {fieldWarning(['dateOverrides', index, 'date']) ??
                              ''}
                          </small>
                        </label>
                        <label>
                          <span>{translate('Navn / merknad')}</span>
                          <input
                            maxLength={120}
                            disabled={busy}
                            placeholder={translate('F.eks. sommerfestival')}
                            value={row.label ?? ''}
                            onChange={(e) =>
                              updateDate(index, { label: e.target.value })
                            }
                          />
                          <small
                            className="schedule-field-warning"
                            aria-hidden="true"
                          >
                            {' '}
                          </small>
                        </label>
                        <label>
                          <span>{translate('Servering')}</span>
                          <select
                            disabled={busy}
                            value={
                              row.closed ? 'closed' : dayMode(row.intervals)
                            }
                            onChange={(e) =>
                              void setDateMode(index, e.target.value)
                            }
                          >
                            <option value="closed">
                              {translate('Stengt')}
                            </option>
                            <option value="open">
                              {translate('Egne tider')}
                            </option>
                            <option value="all-day">
                              {translate('Døgnåpent')}
                            </option>
                          </select>
                          <small
                            className="schedule-field-warning"
                            aria-hidden="true"
                          >
                            {' '}
                          </small>
                        </label>
                        <button
                          data-tone="danger"
                          type="button"
                          className="schedule-remove"
                          disabled={busy}
                          aria-label={translate(
                            'Fjern datounntak {0}',
                            row.date,
                          )}
                          onClick={() => void removeDate(index)}
                        >
                          <Icon name="close" size={18} />
                        </button>
                      </div>
                      {(draft.closedDates.includes(row.date) ||
                        draft.vacationRanges.some(
                          (range) =>
                            range.from <= row.date && range.to >= row.date,
                        )) && (
                        <p className="schedule-rule-note">
                          {translate(
                            'En stengt dato eller periode overstyrer dette unntaket. Fjern eller endre stengingen for å ta disse åpningstidene i bruk.',
                          )}
                        </p>
                      )}
                      {!row.closed && dayMode(row.intervals) !== 'all-day' && (
                        <TimeRanges
                          value={row.intervals}
                          label={translate('Datounntak {0}', row.date)}
                          disabled={busy}
                          onChange={(intervals) =>
                            updateDate(index, { intervals })
                          }
                          errorFor={(range, field) =>
                            fieldWarning([
                              'dateOverrides',
                              index,
                              'intervals',
                              range,
                              field,
                            ])
                          }
                          onRemove={(range) =>
                            void removeRange(
                              row.intervals,
                              range,
                              (intervals) =>
                                updateDate(index, {
                                  intervals,
                                  closed: intervals.length === 0,
                                }),
                            )
                          }
                        />
                      )}
                    </div>
                  </details>
                ))}
              </div>
              {draft.closedDates.length > 0 && (
                <div className="schedule-legacy">
                  <h4>{translate('Stengte datoer fra tidligere')}</h4>
                  <p>
                    {translate(
                      'Disse datoene overstyrer både ukeplan og egne åpningstider.',
                    )}
                  </p>
                  {draft.closedDates.map((date) => (
                    <button
                      data-tone="danger"
                      type="button"
                      key={date}
                      disabled={busy}
                      className="schedule-legacy-date"
                      onClick={() =>
                        void approve(
                          'Fjerne stengt dato?',
                          translate(
                            '{0} følger deretter ukeplanen eller et eget datounntak.',
                            date,
                          ),
                          'Ja, fjern datoen',
                          'danger',
                        ).then((ok) => {
                          if (ok)
                            change((state) => ({
                              ...state,
                              closedDates: state.closedDates.filter(
                                (value) => value !== date,
                              ),
                            }));
                        })
                      }
                    >
                      {date} <Icon name="close" size={14} />
                      <span className="sr-only">
                        {translate('Fjern stengt dato')}
                      </span>
                    </button>
                  ))}
                </div>
              )}
              <details className="schedule-holidays">
                <summary>
                  {translate('Planlegg hellig- og høytidsdager')}{' '}
                  <Icon name="chevron" size={18} />
                </summary>
                <p>
                  {translate(
                    'Du velger selv om trucken skal være åpen. Merk datoene du vil legge til som stengt; eksisterende datounntak endres ikke. Julaften og nyttårsaften kan legges inn som egne datoer over.',
                  )}
                </p>
                <label className="schedule-year">
                  <span>{translate('År')}</span>
                  <input
                    type="number"
                    min={1900}
                    max={2199}
                    value={holidayYear}
                    disabled={busy}
                    onChange={(e) => {
                      setHolidayYear(Number(e.target.value));
                      setHolidaySelection([]);
                    }}
                  />
                </label>
                <div className="schedule-holiday-list">
                  {holidays.map((row) => (
                    <label key={row.date}>
                      <input
                        type="checkbox"
                        disabled={busy || existingDates.has(row.date)}
                        checked={holidaySelection.includes(row.date)}
                        onChange={(e) =>
                          setHolidaySelection((current) =>
                            e.target.checked
                              ? [...current, row.date]
                              : current.filter((value) => value !== row.date),
                          )
                        }
                      />
                      <span>
                        <strong>
                          {row.label
                            .split(' / ')
                            .map((name) => translate(name))
                            .join(' / ')}
                        </strong>
                        <small>
                          {displayDate(
                            row.date,
                            { day: 'numeric', month: 'long' },
                            locale,
                          )}
                          {existingDates.has(row.date)
                            ? ' ' + translate('· har allerede et unntak')
                            : ''}
                        </small>
                      </span>
                    </label>
                  ))}
                </div>
                <div className="schedule-holiday-actions">
                  <button
                    data-tone="secondary"
                    type="button"
                    className="schedule-add"
                    disabled={busy}
                    onClick={() =>
                      setHolidaySelection(
                        holidays
                          .filter((row) => !existingDates.has(row.date))
                          .map((row) => row.date),
                      )
                    }
                  >
                    {translate('Velg alle uten eksisterende unntak')}
                  </button>
                  <button
                    data-tone="warning"
                    type="button"
                    className="button button-secondary"
                    disabled={busy || !chosenHolidays.length}
                    onClick={() => void addHolidays()}
                  >
                    {translate('Legg til')} {chosenHolidays.length || ''}{' '}
                    {translate('valgte som stengt')}
                  </button>
                </div>
              </details>
            </div>
          </details>
          <details className="schedule-card schedule-disclosure">
            <summary className="schedule-section-heading schedule-disclosure-heading">
              <span className="schedule-number">03</span>
              <div>
                <h3>{translate('Stengte perioder')}</h3>
                <p>
                  {translate(
                    'Ferie, vedlikehold eller et annet oppdrag. Begge datoene er inkludert, og perioden overstyrer alle åpningstider.',
                  )}
                </p>
              </div>
              <Icon name="chevron" size={20} />
            </summary>
            <div className="schedule-disclosure-content">
              {!draft.vacationRanges.length && (
                <p className="schedule-empty">
                  {translate(
                    'Ingen stengte perioder. Legg til en når du trenger en pause.',
                  )}
                </p>
              )}
              {draft.vacationRanges.map((row, index) => (
                <details
                  className="schedule-vacation"
                  id={`schedule-vacation-${index}`}
                  key={index}
                >
                  <summary className="schedule-vacation-summary">
                    <strong>{row.label || `${row.from} – ${row.to}`}</strong>
                    <span>
                      {row.label
                        ? `${row.from} – ${row.to}`
                        : translate('Stengt')}
                    </span>
                    <Icon name="chevron" size={18} />
                  </summary>
                  <div className="schedule-vacation-content">
                    <label>
                      <span>{translate('Fra og med')}</span>
                      <input
                        type="date"
                        required
                        disabled={busy}
                        value={row.from}
                        aria-invalid={
                          !!fieldWarning(['vacationRanges', index, 'from'])
                        }
                        onChange={(e) =>
                          change((state) => ({
                            ...state,
                            vacationRanges: state.vacationRanges.map(
                              (item, i) =>
                                i === index
                                  ? { ...item, from: e.target.value }
                                  : item,
                            ),
                          }))
                        }
                      />
                      <small
                        className="schedule-field-warning"
                        aria-live="polite"
                      >
                        {fieldWarning(['vacationRanges', index, 'from']) ?? ''}
                      </small>
                    </label>
                    <label>
                      <span>{translate('Til og med')}</span>
                      <input
                        type="date"
                        required
                        disabled={busy}
                        value={row.to}
                        aria-invalid={
                          !!fieldWarning(['vacationRanges', index, 'to'])
                        }
                        onChange={(e) =>
                          change((state) => ({
                            ...state,
                            vacationRanges: state.vacationRanges.map(
                              (item, i) =>
                                i === index
                                  ? { ...item, to: e.target.value }
                                  : item,
                            ),
                          }))
                        }
                      />
                      <small
                        className="schedule-field-warning"
                        aria-live="polite"
                      >
                        {fieldWarning(['vacationRanges', index, 'to']) ?? ''}
                      </small>
                    </label>
                    <label>
                      <span>{translate('Navn på perioden')}</span>
                      <input
                        maxLength={120}
                        disabled={busy}
                        placeholder={translate('F.eks. sommerferie')}
                        value={row.label ?? ''}
                        onChange={(e) =>
                          change((state) => ({
                            ...state,
                            vacationRanges: state.vacationRanges.map(
                              (item, i) =>
                                i === index
                                  ? { ...item, label: e.target.value }
                                  : item,
                            ),
                          }))
                        }
                      />
                      <small
                        className="schedule-field-warning"
                        aria-hidden="true"
                      >
                        {' '}
                      </small>
                    </label>
                    <button
                      data-tone="danger"
                      type="button"
                      className="schedule-remove"
                      disabled={busy}
                      aria-label={translate(
                        'Fjern stengt periode {0} til {1}',
                        row.from,
                        row.to,
                      )}
                      onClick={() =>
                        void approve(
                          'Fjerne den stengte perioden?',
                          translate(
                            'Ukeplan og datounntak vil gjelde igjen fra {0} til {1}.',
                            row.from,
                            row.to,
                          ),
                          'Ja, fjern perioden',
                          'danger',
                        ).then((ok) => {
                          if (ok)
                            change((state) => ({
                              ...state,
                              vacationRanges: state.vacationRanges.filter(
                                (_, i) => i !== index,
                              ),
                            }));
                        })
                      }
                    >
                      <Icon name="close" size={18} />
                    </button>
                  </div>
                </details>
              ))}
              <button
                data-tone="warning"
                type="button"
                className="schedule-add"
                disabled={busy || draft.vacationRanges.length >= 100}
                onClick={() => {
                  const index = draft.vacationRanges.length;
                  change((state) => ({
                    ...state,
                    vacationRanges: [
                      ...state.vacationRanges,
                      {
                        from: selectedDate,
                        to: addCalendarDays(selectedDate, 6),
                        label: '',
                      },
                    ],
                  }));
                  setTimeout(() => {
                    const section = document.getElementById(
                      `schedule-vacation-${index}`,
                    );
                    if (section instanceof HTMLDetailsElement)
                      section.open = true;
                    section?.querySelector<HTMLInputElement>('input')?.focus();
                  }, 0);
                }}
              >
                {translate('+ Legg til stengt periode')}
              </button>
            </div>
          </details>
          <details className="schedule-card schedule-disclosure">
            <summary className="schedule-section-heading schedule-disclosure-heading">
              <span className="schedule-number">04</span>
              <div>
                <h3>{translate('Bestillingsfrister og grenser')}</h3>
                <p>
                  {translate(
                    'Velg hvor tidlig og hvor langt frem i tid nye oppdrag kan starte. Fristene kontrolleres også på nytt når du godkjenner forespørselen.',
                  )}
                </p>
              </div>
              <Icon name="chevron" size={20} />
            </summary>
            <div className="schedule-disclosure-content">
              <div className="schedule-booking-window">
                <label>
                  <span>{translate('Minste varsel (timer)')}</span>
                  <input
                    type="number"
                    min={0}
                    max={8760}
                    step={1}
                    disabled={busy}
                    value={
                      draft.minimumNoticeHours < 0
                        ? ''
                        : draft.minimumNoticeHours
                    }
                    onChange={(e) =>
                      change((state) => ({
                        ...state,
                        minimumNoticeHours:
                          e.target.value === '' ? -1 : Number(e.target.value),
                      }))
                    }
                  />
                  <small className="schedule-field-warning" aria-live="polite">
                    {fieldWarning(['minimumNoticeHours']) ?? ''}
                  </small>
                  <small>{translate('0 betyr ingen ekstra ventetid.')}</small>
                </label>
                <label>
                  <span>{translate('Maksimalt antall dager frem')}</span>
                  <input
                    type="number"
                    min={1}
                    max={3650}
                    step={1}
                    disabled={busy}
                    placeholder={translate('Ingen grense')}
                    value={draft.maximumAdvanceDays ?? ''}
                    onChange={(e) =>
                      change((state) => ({
                        ...state,
                        maximumAdvanceDays:
                          e.target.value === '' ? null : Number(e.target.value),
                      }))
                    }
                  />
                  <small className="schedule-field-warning" aria-live="polite">
                    {fieldWarning(['maximumAdvanceDays']) ?? ''}
                  </small>
                  <small>
                    {translate('La feltet stå tomt for ingen øvre grense.')}
                  </small>
                </label>
                {(['maxBookingsPerDay', 'maxDurationHours'] as const).map(
                  (field) => (
                    <label key={field}>
                      <span>
                        {field === 'maxBookingsPerDay'
                          ? translate('Maks bestillinger per dag')
                          : translate('Maks varighet per oppdrag (timer)')}
                      </span>
                      <input
                        type="number"
                        min={1}
                        max={field === 'maxDurationHours' ? 24 : undefined}
                        step={1}
                        disabled={busy}
                        placeholder={
                          field === 'maxDurationHours'
                            ? '24'
                            : translate('Ingen grense')
                        }
                        value={draft[field] ?? ''}
                        onChange={(e) => {
                          const value = e.target.value;
                          change((state) => ({
                            ...state,
                            [field]: value === '' ? null : Number(value),
                          }));
                        }}
                      />
                      <small
                        className="schedule-field-warning"
                        aria-live="polite"
                      >
                        {fieldWarning([field]) ?? ''}
                      </small>
                      <small>
                        {field === 'maxBookingsPerDay'
                          ? translate(
                              'Kun godkjente oppdrag teller på startdatoen. Tomt felt gir ingen grense.',
                            )
                          : translate(
                              'Uten riggetid. La feltet stå tomt for 24 timer.',
                            )}
                      </small>
                    </label>
                  ),
                )}
              </div>
              {currentPreview && (
                <p className="schedule-help">
                  {translate('Tidligste start med denne planen:')}{' '}
                  {new Intl.DateTimeFormat(locale, {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                    timeZone: 'Europe/Oslo',
                  }).format(
                    new Date(currentPreview.bookingWindow.earliestStartAt),
                  )}
                  .{' '}
                  {currentPreview.bookingWindow.latestStartDate
                    ? translate(
                        'Siste tillatte startdato: {0}.',
                        displayDate(
                          currentPreview.bookingWindow.latestStartDate,
                          { day: 'numeric', month: 'long', year: 'numeric' },
                          locale,
                        ),
                      )
                    : translate('Ingen siste startdato satt.')}
                </p>
              )}
            </div>
          </details>
        </div>
        <aside className="schedule-preview schedule-card">
          <div className="schedule-section-heading">
            <span
              className="schedule-number schedule-calendar-icon"
              aria-hidden="true"
            >
              <Icon name="calendar" size={18} />
            </span>
            <div>
              <h3>{translate('Kalender')}</h3>
              <p>
                {dirty
                  ? translate('Forhåndsvisning av ulagret utkast')
                  : translate('Lagret plan')}{' '}
                {translate('· Norsk tid (Europe/Oslo)')}
              </p>
            </div>
          </div>
          <div className="schedule-month-nav">
            <button
              data-tone="neutral"
              type="button"
              className="schedule-icon-button"
              aria-label={translate('Forrige måned')}
              onClick={() => goMonth(monthShift(month, -1))}
            >
              <Icon name="back" size={18} />
            </button>
            <h4>
              {displayDate(
                `${month}-01`,
                { month: 'long', year: 'numeric' },
                locale,
              )}
            </h4>
            <button
              data-tone="neutral"
              type="button"
              className="schedule-icon-button"
              aria-label={translate('Neste måned')}
              onClick={() => goMonth(monthShift(month, 1))}
            >
              <Icon name="arrow" size={18} />
            </button>
          </div>
          <button
            data-tone="neutral"
            type="button"
            className="schedule-add"
            onClick={() => {
              goMonth(today.slice(0, 7));
              setSelectedDate(today);
            }}
          >
            {translate('Gå til i dag')}
          </button>
          {previewError ? (
            <div className="service-banner error" role="alert">
              <p>{translate(previewError)}</p>
              <button
                data-tone="secondary"
                type="button"
                className="schedule-add"
                onClick={() => setRefresh((value) => value + 1)}
              >
                {translate('Prøv forhåndsvisning igjen')}
              </button>
            </div>
          ) : !calendarData ? (
            <div
              className="schedule-calendar-loading"
              role="status"
              aria-label={translate('Kalenderforhåndsvisning')}
              aria-busy="true"
            >
              <div
                className="schedule-calendar schedule-calendar-skeleton"
                aria-hidden="true"
              >
                {weekDays.map((day) => (
                  <span className="schedule-calendar-weekday" key={day.id}>
                    {translate(day.short)}
                  </span>
                ))}
                {Array.from({ length: calendarLeadingDays }, (_, index) => (
                  <span key={`skeleton-blank-${index}`} aria-hidden="true" />
                ))}
                {Array.from({ length: daysInMonth }, (_, index) => (
                  <span
                    className="schedule-calendar-skeleton-day"
                    key={index}
                  />
                ))}
              </div>
              <div className="schedule-calendar-legend" aria-hidden="true">
                <span>
                  <i className="open-dot" /> {translate('Åpent')}
                </span>
                <span>
                  <i className="closed-dot" /> {translate('Stengt')}
                </span>
                <span>
                  <i className="special-dot" /> {translate('Unntak / ferie')}
                </span>
                <span>
                  <i className="booked-dot" />{' '}
                  {translate('Godkjent reservasjon')}
                </span>
              </div>
              <div
                className="schedule-day-detail schedule-day-detail-skeleton"
                aria-hidden="true"
              >
                <strong>
                  {translate('Dagens åpningstider og reservasjoner')}
                </strong>
                <span />
                <span />
                <span />
              </div>
            </div>
          ) : (
            <>
              <div
                className="schedule-calendar"
                aria-label={translate(
                  'Kalender for {0}',
                  displayDate(
                    `${month}-01`,
                    { month: 'long', year: 'numeric' },
                    locale,
                  ),
                )}
              >
                {weekDays.map((day) => (
                  <span className="schedule-calendar-weekday" key={day.id}>
                    {translate(day.short)}
                  </span>
                ))}
                {Array.from(
                  { length: (calendarData.days[0].weekday + 6) % 7 },
                  (_, index) => (
                    <span key={`blank-${index}`} aria-hidden="true" />
                  ),
                )}
                {calendarData.days.map((day) => (
                  <button
                    type="button"
                    key={day.date}
                    className={`schedule-calendar-day ${!validation.success ? 'is-invalid' : ''} ${day.closed ? 'is-closed' : 'is-open'} ${day.source !== 'weekly' ? 'is-special' : ''} ${day.date === today ? 'is-today' : ''}`}
                    aria-label={`${displayDate(day.date, { weekday: 'long', day: 'numeric', month: 'long' }, locale)}: ${day.closed ? translate('stengt') : day.intervals.map(intervalLabel).join(', ')}${day.label ? `, ${day.label}` : ''}${dayReservations(day.date).length ? translate(', {0} godkjente reservasjoner', dayReservations(day.date).length) : ''}`}
                    aria-pressed={selectedDate === day.date}
                    disabled={!validation.success}
                    onClick={() => {
                      setSelectedDate(day.date);
                      setDateToAdd(day.date);
                    }}
                  >
                    <span>{Number(day.date.slice(-2))}</span>
                    <i className="schedule-day-status-dot" aria-hidden="true" />
                    {dayReservations(day.date).length > 0 && (
                      <b
                        className="schedule-booking-marker"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                ))}
              </div>
              <div className="schedule-calendar-legend">
                <span>
                  <i className="open-dot" /> {translate('Åpent')}
                </span>
                <span>
                  <i className="closed-dot" /> {translate('Stengt')}
                </span>
                <span>
                  <i className="special-dot" /> {translate('Unntak / ferie')}
                </span>
                <span>
                  <i className="booked-dot" />{' '}
                  {translate('Godkjent reservasjon')}
                </span>
              </div>
              {selectedDay && (
                <details
                  className="schedule-day-detail"
                  aria-live="polite"
                  open
                >
                  <summary>
                    {displayDate(
                      selectedDate,
                      {
                        weekday: 'long',
                        day: 'numeric',
                        month: 'long',
                      },
                      locale,
                    )}
                    <Icon name="chevron" size={18} />
                  </summary>
                  <div className="schedule-day-detail-content">
                    <span className="eyebrow">
                      {translate(sourceLabels[selectedDay.source])}
                    </span>
                    <h4>{translate('Åpningstider og reservasjoner')}</h4>
                    {selectedDay.label && (
                      <p>
                        <strong>{selectedDay.label}</strong>
                      </p>
                    )}
                    <p>
                      {selectedDay.closed
                        ? translate('Stengt hele dagen')
                        : selectedDay.intervals.map(intervalLabel).join(' · ')}
                    </p>
                    {selectedReservations.length > 0 && (
                      <div className="schedule-reservations">
                        <strong>
                          {selectedReservations.length} {translate('godkjente')}{' '}
                          {selectedReservations.length === 1
                            ? translate('reservasjon')
                            : translate('reservasjoner')}
                        </strong>
                        <ul>
                          {selectedReservations.map((row) => (
                            <li key={row.bookingId}>
                              <span>
                                {translate('Servering:')}{' '}
                                {instantLabel(row.startsAt)} –{' '}
                                {instantLabel(row.endsAt)}
                              </span>
                              <small>
                                {translate('Opptatt med rigg/rydding:')}{' '}
                                {instantLabel(row.reservedStartsAt)} –{' '}
                                {instantLabel(row.reservedEndsAt)}
                              </small>
                              <small>
                                {translate('Referanse')}{' '}
                                {row.bookingId.slice(0, 8)}
                              </small>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {selectedConflicts.length > 0 && (
                      <p className="schedule-conflict">
                        {selectedConflicts.length}{' '}
                        {translate(
                          'godkjente bookinger berøres av planen denne dagen.',
                        )}
                      </p>
                    )}
                    <button
                      data-tone="secondary"
                      type="button"
                      disabled={busy}
                      className="schedule-add"
                      onClick={() => addDate(selectedDate)}
                    >
                      {translate('Tilpass denne datoen →')}
                    </button>
                  </div>
                </details>
              )}
              {calendarData.conflicts.length > 0 && (
                <div className="service-banner error">
                  <strong>
                    {calendarData.conflicts.length}{' '}
                    {translate(
                      'fremtidige, godkjente bookinger krever oppfølging',
                    )}
                  </strong>
                  <p>
                    {translate(
                      'Varslet gjelder alle fremtidige datoer, ikke bare måneden som vises. Bookingene beholdes og avlyses ikke selv om du endrer åpningstidene. Se hver forespørsel før du avklarer endringen.',
                    )}
                  </p>
                  <ul>
                    {calendarData.conflicts.map((row) => (
                      <li key={row.bookingId}>
                        {displayDate(
                          osloTime(new Date(row.startsAt)).date,
                          undefined,
                          locale,
                        )}{' '}
                        {translate('· referanse')} {row.bookingId.slice(0, 8)}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
          <p className="schedule-help">
            {translate(
              'Ferie og stengte datoer går foran ukeplanen. Et datounntak erstatter hele datoen, også nattåpning fra dagen før. Rigg før og etter servering reserverer tid, men trenger ikke ligge innenfor serveringstidene.',
            )}
          </p>
        </aside>
      </div>
      {dirty && (
        <div className="schedule-savebar is-dirty">
          <div>
            <strong>{translate('Endringene er ikke lagret')}</strong>
            <span>
              {translate(
                'Lagre for å bruke den oppdaterte planen på nye forespørsler.',
              )}
            </span>
          </div>
          <div>
            <button
              data-tone="danger"
              type="button"
              className="button button-secondary"
              disabled={busy || !dirty}
              onClick={() => void discard()}
            >
              {translate('Forkast')}
            </button>
            <button
              data-tone="primary"
              type="button"
              className="button button-primary"
              disabled={busy || !dirty || !validation.success}
              onClick={() => void save()}
            >
              {busy ? translate('Lagrer …') : translate('Lagre åpningstider')}
              <Icon name="check" size={18} />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
