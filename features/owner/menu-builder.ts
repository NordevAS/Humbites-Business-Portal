import { parseMoney } from './money';

export const kinds = {
  single: ['Enkeltvalg', 'Kunden kan velge ett alternativ.'],
  multiple: ['Flervalg', 'Kunden kan velge flere alternativer.'],
  quantity: ['Valg med antall', 'Kunden bestemmer antall av hvert alternativ.'],
  automatic: [
    'Automatisk inkludert',
    'Alle alternativene følger med i bestillingen.',
  ],
};
export const languages = { nb: 'Norsk', en: 'Engelsk' };
export type Language = keyof typeof languages;
export type MenuTexts = Partial<Record<Language, string>>;
export function cleanTexts(texts: MenuTexts) {
  const result: MenuTexts = {};
  for (const lang of Object.keys(languages) as Language[]) {
    const value = texts[lang]?.trim();
    if (value) result[lang] = value;
  }
  return Object.keys(result).length ? result : undefined;
}
export type Group = {
  serving?: 'one' | 'each' | 'perGuest' | 'unlimited' | 'event';
  portions?: number;
  names?: MenuTexts;
  descriptions?: MenuTexts;
  enabled?: boolean;
  name: string;
  description: string;
  type: keyof typeof kinds;
  min: number;
  max: number | null;
  options: {
    description?: string;
    image?: string;
    allergens?: string[];
    available?: number;
    method?: 'person' | 'portion' | 'fixed';
    name: string;
    names?: MenuTexts;
    priceMinor: number;
  }[];
};
export type MenuPlan = {
  pricing?:
    | { model: 'attendance'; fee: number }
    | { model: 'package'; fee: number; capacity: number; extra?: number };
  basePriceMinor: number;
  minimumTotalMinor?: number;
  groups: Group[];
};
export const emptyMenu: MenuPlan = { basePriceMinor: 0, groups: [] };
export const kroner = (minor: number) => String(minor / 100).replace('.', ',');
export function amount(value: string) {
  // Norwegian thousands separators, including pasted amounts such as 5.000 or 5 000.
  const input = value.trim();
  const n = parseMoney(
    /^\d{1,3}([.\s]\d{3})+(,\d{1,2})?$/.test(input)
      ? input.replace(/[.\s]/g, '')
      : input,
  );
  if (n > 100000000) throw Error('Prisen kan være maks 1 000 000 kr.');
  return n;
}
export function includedFirst(group: Group): Group {
  return {
    ...group,
    options: [...group.options].sort(
      (a, b) => Number(a.priceMinor > 0) - Number(b.priceMinor > 0),
    ),
  };
}

// A move across the price boundary would be undone on save.
export function optionMoves(options: { price: string }[]) {
  const moves = options.map(() => ({ up: -1, down: -1 }));
  const last = [-1, -1];
  options.forEach(({ price }, index) => {
    let tier: number;
    try {
      tier = Number(amount(price) > 0);
    } catch {
      return;
    }
    const previous = last[tier];
    if (previous !== -1) {
      moves[index].up = previous;
      moves[previous].down = index;
    }
    last[tier] = index;
  });
  return moves;
}

export function rule({ type, min, max }: Pick<Group, 'type' | 'min' | 'max'>) {
  if (type === 'automatic') return 'Alle alternativene følger med';
  const unit = type === 'quantity' ? ' totalt' : '';
  if (!min)
    return (
      (max === null
        ? 'Valgfritt antall'
        : 'Velg opptil ' + max + ' (valgfritt)') + unit
    );
  return (
    (max === null
      ? 'Velg minst ' + min
      : 'Velg ' + min + (min === max ? '' : '–' + max)) + unit
  );
}
export function validate(group: Group) {
  const { name, min, max, type, options } = group;
  if (!name.trim() || !options.length || options.some((o) => !o.name.trim()))
    throw Error('Gi gruppen og alle alternativene et navn.');
  if (
    new Set(options.map((o) => o.name.trim().toLowerCase())).size !==
    options.length
  )
    throw Error('Gi hvert alternativ et unikt navn.');
  for (const lang of Object.keys(languages) as Language[]) {
    const labels = options.map((o) =>
      (o.names?.[lang] ?? o.name).trim().toLowerCase(),
    );
    if (new Set(labels).size !== labels.length)
      throw Error(
        'Gi alternativene ulike navn på ' + languages[lang].toLowerCase() + '.',
      );
  }
  if (
    !Number.isSafeInteger(min) ||
    min < 0 ||
    (max !== null && (!Number.isSafeInteger(max) || max < 1 || min > max))
  )
    throw Error('Kontroller minimum og maksimum.');
  if (type === 'multiple' && (max ?? min) > options.length)
    throw Error('Legg til flere alternativer eller reduser antall valg.');
}
export function preview(
  plan: MenuPlan,
  guests: number,
  choices: number[][],
  fixedFeeMinor = 0,
  upgrades: number[][] = [],
) {
  let perPerson = plan.basePriceMinor;
  let fixed = fixedFeeMinor;
  const rows = plan.groups
    .filter((group) => group.enabled !== false)
    .map((group, i) => {
      const counts = group.options.map((_, j) =>
        group.type === 'automatic' ? 1 : (choices[i]?.[j] ?? 0),
      );
      const count = counts.reduce((a, b) => a + b, 0);
      const valid =
        count >= group.min && (group.max === null || count <= group.max);
      group.options.forEach((o, j) => {
        if (!counts[j]) return;
        const method =
          o.method ?? (group.type === 'quantity' ? 'portion' : 'person');
        if (method === 'person') perPerson += o.priceMinor;
        else
          fixed +=
            o.priceMinor *
            (method === 'fixed'
              ? 1
              : group.type === 'quantity'
                ? counts[j]
                : (upgrades[i]?.[j] ?? 0));
      });
      return { group, counts, count, valid };
    });
  const pricing = plan.pricing;
  const base =
    pricing?.model === 'package'
      ? pricing.fee +
        Math.max(0, guests - pricing.capacity) * (pricing.extra ?? 0)
      : plan.basePriceMinor * guests + (pricing?.fee ?? 0);
  const extras =
    fixed - fixedFeeMinor + (perPerson - plan.basePriceMinor) * guests;
  const regular = base + fixedFeeMinor + extras;
  const minimum = plan.minimumTotalMinor ?? 0;
  const included = plan.basePriceMinor
    ? Math.max(
        0,
        Math.floor(
          (minimum - fixedFeeMinor - (pricing?.fee ?? 0)) / plan.basePriceMinor,
        ),
      )
    : 0;
  return {
    rows,
    regular,
    extras,
    total: Math.max(base + fixedFeeMinor, minimum) + extras,
    included,
    perPerson,
    fixed,
  };
}
