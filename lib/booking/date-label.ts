export function dateLabel(date: string, locale = 'nb-NO') {
  if (!date)
    return locale === 'en-GB' ? 'Date to be confirmed' : 'Dato velges senere';
  const parsed = new Date(`${date}T12:00:00Z`);
  if (!Number.isFinite(parsed.getTime()))
    return locale === 'en-GB' ? 'Choose a valid date' : 'Velg en gyldig dato';
  return new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(parsed);
}
