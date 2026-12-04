/*
 * Public entry of the webui i18n module.
 */

export { catalog } from './i18n-engine/load'
export {
  I18nProvider,
  SYSTEM_PREFERENCE,
  applyLocale,
  browserLocale,
  getLocale,
  getLocalePreference,
  normalizePreference,
  resolvePreference,
  languages,
  setLocale,
  subscribeLocale,
  t,
  translate,
  useI18n,
} from './i18n-engine/runtime'
export type { I18nContextValue, LanguageInfo, TranslateParams } from './i18n-engine/runtime'
export { PAGE_KEY_PREFIX, isPageKey, toCatalogKey, toPageKey } from './i18n-engine/keys'
export { EXAMPLE_LOCALE_FILE, buildCatalog } from './i18n-engine/catalog'
export type { Catalog, KeysGroup, LanguageCatalog, LocaleMeta } from './i18n-engine/catalog'
