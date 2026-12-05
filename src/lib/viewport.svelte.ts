export interface ViewportMediaQueryLike {
  readonly matches: boolean
  addEventListener: (type: 'change', listener: (event: MediaQueryListEvent) => void) => void
  removeEventListener: (type: 'change', listener: (event: MediaQueryListEvent) => void) => void
}

export interface ViewportOptions {
  matchMedia?: (query: string) => ViewportMediaQueryLike
}

export const MOBILE_QUERY = '(max-width: 767.98px)'
export const LG_QUERY = '(min-width: 1024px)'
export const XL_QUERY = '(min-width: 1280px)'

export function createViewportState(options: ViewportOptions = {}) {
  const mm =
    options.matchMedia ??
    (typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? (q: string) => window.matchMedia(q)
      : null)

  const mobileMq = mm ? mm(MOBILE_QUERY) : null
  const lgMq = mm ? mm(LG_QUERY) : null
  const xlMq = mm ? mm(XL_QUERY) : null

  let isMobile = $state<boolean>(mobileMq?.matches ?? false)
  let isLg = $state<boolean>(lgMq?.matches ?? true)
  let isXl = $state<boolean>(xlMq?.matches ?? false)

  const onMobileChange = (event: MediaQueryListEvent) => {
    isMobile = event.matches
  }
  const onLgChange = (event: MediaQueryListEvent) => {
    isLg = event.matches
  }
  const onXlChange = (event: MediaQueryListEvent) => {
    isXl = event.matches
  }

  mobileMq?.addEventListener('change', onMobileChange)
  lgMq?.addEventListener('change', onLgChange)
  xlMq?.addEventListener('change', onXlChange)

  return {
    get isMobile(): boolean {
      return isMobile
    },
    get isLg(): boolean {
      return isLg
    },
    get isXl(): boolean {
      return isXl
    },
    destroy() {
      mobileMq?.removeEventListener('change', onMobileChange)
      lgMq?.removeEventListener('change', onLgChange)
      xlMq?.removeEventListener('change', onXlChange)
    },
  }
}

export const viewport = createViewportState()

