import { languages, type Language } from './menu-builder';

export type AboutTranslations = Partial<
  Record<Language, { title?: string; description?: string }>
>;
export const aboutLanguages = Object.keys(languages) as Language[];

export function cleanAboutTranslations(input: AboutTranslations) {
  const result: AboutTranslations = {};
  for (const lang of aboutLanguages) {
    const title = input[lang]?.title?.trim();
    const description = input[lang]?.description?.trim();
    if (title || description) {
      result[lang] = {
        ...(title && { title }),
        ...(description && { description }),
      };
    }
  }
  return result;
}
