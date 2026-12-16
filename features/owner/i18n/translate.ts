import english from './en.json';

export type Language = 'nb' | 'en';
export type Translate = (source: string, ...values: unknown[]) => string;
const messages: Record<string, string> = english;

export function translator(language: Language): Translate {
  return (source, ...values) => {
    const text =
      language === 'en' && Object.hasOwn(messages, source)
        ? messages[source]
        : source;
    return values.length
      ? text.replace(/\{(\d+)\}/g, (_, index) => String(values[index]))
      : text;
  };
}
