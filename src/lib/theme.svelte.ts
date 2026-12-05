import { createPref, type PersistedStateOptions, type UITheme } from './persisted.svelte'

export type ResolvedTheme = 'light' | 'dark'

export interface MediaQueryListLike {
  readonly matches: boolean
  addEventListener: (type: 'change', listener: (event: MediaQueryListEvent) => void) => void
  removeEventListener: (type: 'change', listener: (event: MediaQueryListEvent) => void) => void
}

export interface ThemeControllerOptions extends PersistedStateOptions {
  matchMedia?: (query: string) => MediaQueryListLike
  documentElement?: {
    classList: {
      toggle: (token: string, force?: boolean) => boolean
    }
    style?: {
      colorScheme?: string
    }
  } | null
}

export function resolveTheme(preference: UITheme, systemPrefersDark: boolean): ResolvedTheme {
  if (preference === 'dark') return 'dark'
  if (preference === 'light') return 'light'
  return systemPrefersDark ? 'dark' : 'light'
}

export function createThemeController(options: ThemeControllerOptions = {}) {
  const pref = createPref('ui-theme', {
    storage: options.storage,
    channelFactory: options.channelFactory,
  })

  const mq: MediaQueryListLike | null =
    options.matchMedia !== undefined
      ? options.matchMedia('(prefers-color-scheme: dark)')
      : typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-color-scheme: dark)')
        : null

  const initialSystemDark = mq?.matches ?? false
  let systemPrefersDark = $state<boolean>(initialSystemDark)

  const docEl =
    options.documentElement !== undefined
      ? options.documentElement
      : typeof document !== 'undefined'
        ? document.documentElement
        : null

  const applyToDom = (resolved: ResolvedTheme) => {
    if (!docEl) return
    docEl.classList.toggle('dark', resolved === 'dark')
    if (docEl.style) {
      docEl.style.colorScheme = resolved
    }
  }

  const onMediaChange = (event: MediaQueryListEvent) => {
    systemPrefersDark = event.matches
    applyToDom(resolveTheme(pref.value, systemPrefersDark))
  }

  mq?.addEventListener('change', onMediaChange)

  const initialResolved = resolveTheme(pref.value, initialSystemDark)
  applyToDom(initialResolved)

  return {
    get preference(): UITheme {
      return pref.value
    },
    set preference(next: UITheme) {
      pref.value = next
      applyToDom(resolveTheme(next, systemPrefersDark))
    },
    get resolvedTheme(): ResolvedTheme {
      return resolveTheme(pref.value, systemPrefersDark)
    },
    setTheme(next: UITheme) {
      pref.value = next
      applyToDom(resolveTheme(next, systemPrefersDark))
    },
    syncDom() {
      applyToDom(resolveTheme(pref.value, systemPrefersDark))
    },
    destroy() {
      mq?.removeEventListener('change', onMediaChange)
      pref.destroy()
    },
  }
}

export const themeController = createThemeController()

