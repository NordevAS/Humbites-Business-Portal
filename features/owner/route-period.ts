type Period = { from: string; to: string };

export function overlapsStop(from: string, to: string, stops: Period[]) {
  return stops.some((stop) => stop.from <= to && from <= stop.to);
}

export function pickPeriod(
  period: Period,
  field: 'from' | 'to',
  day: string,
  stops: Period[],
): Period | null {
  if (overlapsStop(day, day, stops)) return null;
  if (field === 'from' || !period.from || day < period.from)
    return { from: day, to: '' };
  if (overlapsStop(period.from, day, stops)) return null;
  return { from: period.from, to: day };
}
