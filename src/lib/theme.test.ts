import { describe, expect, it } from 'bun:test'
import { createThemeController, resolveTheme, type MediaQueryListLike } from './theme.svelte'
import { createViewportState, LG_QUERY, MOBILE_QUERY, XL_QUERY } from './viewport.svelte'

function createFakeMediaQuery(initialMatches: boolean) {
  let matches = initialMatches
  const listeners = new Set<(event: MediaQueryListEvent) => void>()
  const mq: MediaQueryListLike = {
    get matches() {
      return matches
    },
    addEventListener(_type, listener) {
      listeners.add(listener)
    },
    removeEventListener(_type, listener) {
      listeners.delete(listener)
    },
  }
  return {
    mq,
    setMatches(next: boolean) {
      matches = next
      for (const listener of listeners) {
        listener({ matches: next } as MediaQueryListEvent)
      }
    },
    listenerCount: () => listeners.size,
  }
}

describe('themeController', () => {
  it('resolves explicit and system themes', () => {
    expect(resolveTheme('light', true)).toBe('light')
    expect(resolveTheme('dark', false)).toBe('dark')
    expect(resolveTheme('system', true)).toBe('dark')
    expect(resolveTheme('system', false)).toBe('light')
  })

  it('syncs .dark class and responds to prefers-color-scheme changes', () => {
    const store = new Map<string, string>()
    const fakeMq = createFakeMediaQuery(false)
    let hasDark = false
    const style: { colorScheme?: string } = {}

    const controller = createThemeController({
      storage: {
        getItem: (k) => store.get(k) ?? null,
        setItem: (k, v) => {
          store.set(k, v)
        },
      },
      channelFactory: () => null,
      matchMedia: () => fakeMq.mq,
      documentElement: {
        classList: {
          toggle: (_token, force) => {
            hasDark = Boolean(force)
            return hasDark
          },
        },
        style,
      },
    })

    expect(controller.preference).toBe('system')
    expect(controller.resolvedTheme).toBe('light')
    expect(hasDark).toBe(false)
    expect(style.colorScheme).toBe('light')

    fakeMq.setMatches(true)
    expect(controller.resolvedTheme).toBe('dark')
    expect(hasDark).toBe(true)
    expect(style.colorScheme).toBe('dark')

    controller.setTheme('light')
    expect(controller.resolvedTheme).toBe('light')
    expect(hasDark).toBe(false)
    expect(store.get('ui-theme')).toBe('"light"')

    controller.destroy()
    expect(fakeMq.listenerCount()).toBe(0)
  })
})

describe('viewport', () => {
  it('tracks responsive breakpoints reactively', () => {
    const mqs = new Map<string, ReturnType<typeof createFakeMediaQuery>>([
      [MOBILE_QUERY, createFakeMediaQuery(true)],
      [LG_QUERY, createFakeMediaQuery(false)],
      [XL_QUERY, createFakeMediaQuery(false)],
    ])

    const vp = createViewportState({
      matchMedia: (q) => mqs.get(q)!.mq,
    })

    expect(vp.isMobile).toBe(true)
    expect(vp.isLg).toBe(false)
    expect(vp.isXl).toBe(false)

    mqs.get(MOBILE_QUERY)!.setMatches(false)
    mqs.get(LG_QUERY)!.setMatches(true)
    mqs.get(XL_QUERY)!.setMatches(true)

    expect(vp.isMobile).toBe(false)
    expect(vp.isLg).toBe(true)
    expect(vp.isXl).toBe(true)

    vp.destroy()
    expect(mqs.get(MOBILE_QUERY)!.listenerCount()).toBe(0)
  })
})

