/*
 * Page side key convention.
 * keys.json and locale files store bare "<section>.<key>" identifiers;
 * the "i18n_" prefix only exists in webui page code and is stripped before lookup.
 */

export const PAGE_KEY_PREFIX = 'i18n_'

export function toPageKey(catalogKey: string): string {
  return `${PAGE_KEY_PREFIX}${catalogKey}`
}

export function toCatalogKey(pageKey: string): string {
  return pageKey.startsWith(PAGE_KEY_PREFIX) ? pageKey.slice(PAGE_KEY_PREFIX.length) : pageKey
}

export function isPageKey(value: string): boolean {
  return value.startsWith(PAGE_KEY_PREFIX)
}
