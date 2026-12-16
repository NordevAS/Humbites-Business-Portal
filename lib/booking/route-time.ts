type Period = { from: string; to: string; fromTime?: string; toTime?: string };

function minutes(time: string) {
  return Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
}

// Half-open local times. Older stops cover the entire last day.
export function stopWindow(stop: Period, date: string) {
  if (date < stop.from || date > stop.to) return;
  const start =
    date === stop.from && stop.fromTime ? minutes(stop.fromTime) : 0;
  const end = date === stop.to && stop.toTime ? minutes(stop.toTime) : 1440;
  if (start < end) return { start, end };
}

export const startKey = (stop: Period) =>
  stop.from + (stop.fromTime ?? '00:00');
export const endKey = (stop: Period) => stop.to + (stop.toTime ?? '24:00');

export function validStops(stops: Period[]) {
  const sorted = [...stops].sort((a, b) =>
    startKey(a).localeCompare(startKey(b)),
  );
  return sorted.every(
    (stop, i) =>
      !!stop.fromTime === !!stop.toTime &&
      startKey(stop) < endKey(stop) &&
      (!i || endKey(sorted[i - 1]) <= startKey(stop)),
  );
}
