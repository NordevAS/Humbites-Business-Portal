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
  names?: MenuTexts;
  descriptions?: MenuTexts;
  enabled?: boolean;
  name: string;
  description: string;
  type: keyof typeof kinds;
  min: number;
  max: number | null;
  options: {
    name: string;
    names?: MenuTexts;
    max?: number;
    priceMinor: number;
  }[];
};
export type MenuPlan = {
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

export function rule(
  { type, min, max }: Pick<Group, 'type' | 'min' | 'max'>,
  translate = (key: string) => key,
) {
  if (type === 'automatic') return translate('Alle alternativene følger med');
  const unit = type === 'quantity' ? ' ' + translate('totalt') : '';
  if (!min)
    return (
      (max === null
        ? translate('Valgfritt antall')
        : translate('Velg opptil') +
          ' ' +
          max +
          ' ' +
          translate('(valgfritt)')) + unit
    );
  return (
    (max === null
      ? translate('Velg minst') + ' ' + min
      : translate('Velg') + ' ' + min + (min === max ? '' : '–' + max)) + unit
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
  if (
    options.some(
      (o) =>
        o.max !== undefined &&
        (type !== 'quantity' || !Number.isSafeInteger(o.max) || o.max < 1),
    )
  )
    throw Error('Maks per rett må være et heltall på minst 1.');
  if (
    type === 'quantity' &&
    options.reduce((sum, o) => sum + (o.max ?? Infinity), 0) < min
  )
    throw Error(
      'Maksgrensene per rett er for lave til å nå minimum for gruppen.',
    );
  if (type === 'multiple' && (max ?? min) > options.length)
    throw Error('Legg til flere alternativer eller reduser antall valg.');
}
export function preview(
  plan: MenuPlan,
  guests: number,
  choices: number[][],
  fixedFeeMinor = 0,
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
        group.options.every((o, j) => counts[j] <= (o.max ?? Infinity)) &&
        count >= group.min &&
        (group.max === null || count <= group.max);
      group.options.forEach((o, j) => {
        if (group.type === 'quantity') fixed += o.priceMinor * counts[j];
        else perPerson += o.priceMinor * counts[j];
      });
      return { group, counts, count, valid };
    });
  const regular = fixed + perPerson * guests;
  const minimum = plan.minimumTotalMinor ?? 0;
  const included = perPerson
    ? Math.max(0, Math.floor((minimum - fixed) / perPerson))
    : 0;
  return {
    rows,
    regular,
    total: Math.max(regular, minimum),
    included,
    perPerson,
    fixed,
  };
}
