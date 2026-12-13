/**
 * The languages people can use this service in, as for apps/id, which keeps
 * the one each person prefers: English, and New York City's designated
 * citywide languages under Local Law 30 of 2017, Chinese in both its scripts,
 * with Italian and German. Each by its own name, since the person looking for it may read no other.
 *
 * Also imported by `next.config.ts`, so keep this free of anything that only
 * runs in a request.
 */

export const LANGUAGES = [
  { locale: 'en', name: 'English' },
  { locale: 'es', name: 'Español' },
  { locale: 'zh-Hans', name: '简体中文' },
  { locale: 'zh-Hant', name: '繁體中文' },
  { locale: 'ru', name: 'Русский' },
  { locale: 'bn', name: 'বাংলা' },
  { locale: 'ht', name: 'Kreyòl Ayisyen' },
  { locale: 'ko', name: '한국어' },
  { locale: 'ar', name: 'العربية' },
  { locale: 'ur', name: 'اردو' },
  { locale: 'fr', name: 'Français' },
  { locale: 'pl', name: 'Polski' },
  { locale: 'it', name: 'Italiano' },
  { locale: 'de', name: 'Deutsch' },
] as const

export type Language = (typeof LANGUAGES)[number]
export type LanguageTag = Language['locale']

export const DEFAULT_LANGUAGE = 'en' satisfies LanguageTag

export const LANGUAGE_TAGS = LANGUAGES.map(({ locale }) => locale) as [LanguageTag, ...LanguageTag[]]

/** For a Select: every language by its own name, so whoever needs one can find it. */
export const LANGUAGE_OPTIONS = LANGUAGES.map(({ locale, name }) => ({ value: locale as LanguageTag, label: name }))
