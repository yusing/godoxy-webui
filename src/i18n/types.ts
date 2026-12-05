import type en from './locales/en.json'

export type TranslationResource = typeof en

export const SUPPORTED_LOCALES = [{ code: 'en', label: 'English', nativeLabel: 'English' }] as const

export type AppLocale = (typeof SUPPORTED_LOCALES)[number]['code']
export type LanguagePreference = 'system' | AppLocale

export type LocaleMetadata = {
  readonly code: AppLocale
  readonly label: string
  readonly nativeLabel: string
}

declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'translation'
    resources: {
      translation: TranslationResource
    }
  }
}
