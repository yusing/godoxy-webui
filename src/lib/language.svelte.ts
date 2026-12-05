import { i18n, type SupportedLocale } from '@/i18n/index.svelte'
import { createPref, type UILanguage } from './persisted.svelte'

function syncDocumentLang(lang: SupportedLocale) {
  if (typeof document !== 'undefined') {
    document.documentElement.lang = lang
  }
}

function createLanguageController() {
  const pref = createPref('ui-language')
  i18n.setLocale(pref.value)
  syncDocumentLang(i18n.locale)

  return {
    get preference(): UILanguage {
      return pref.value
    },
    get locale(): SupportedLocale {
      return i18n.locale
    },
    setLanguage(next: UILanguage): SupportedLocale {
      pref.value = next
      const resolved = i18n.setLocale(next)
      syncDocumentLang(resolved)
      return resolved
    },
    sync(): SupportedLocale {
      const resolved = i18n.setLocale(pref.value)
      syncDocumentLang(resolved)
      return resolved
    },
  }
}

export const languageController = createLanguageController()

