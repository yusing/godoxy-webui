import { describe, expect, it } from 'bun:test'
import { isOverlayOpen, resolveSafeRedirect, shouldIgnoreGlobalShortcut } from './shortcuts'

describe('shortcuts & redirect helpers', () => {
  it('ignores shortcuts inside inputs, contentEditable, CodeMirror, xterm, menus, tabs, and overlays', () => {
    const emptyDoc = { querySelector: () => null }
    expect(shouldIgnoreGlobalShortcut({ tagName: 'INPUT' } as unknown as EventTarget, emptyDoc)).toBe(true)
    expect(shouldIgnoreGlobalShortcut({ tagName: 'textarea' } as unknown as EventTarget, emptyDoc)).toBe(true)
    expect(shouldIgnoreGlobalShortcut({ tagName: 'SELECT' } as unknown as EventTarget, emptyDoc)).toBe(true)
    expect(
      shouldIgnoreGlobalShortcut(
        { tagName: 'DIV', isContentEditable: true } as unknown as EventTarget,
        emptyDoc
      )
    ).toBe(true)
    expect(
      shouldIgnoreGlobalShortcut(
        {
          tagName: 'DIV',
          closest: (sel: string) => (sel.includes('.cm-editor') ? {} : null),
        } as unknown as EventTarget,
        emptyDoc
      )
    ).toBe(true)
    expect(
      shouldIgnoreGlobalShortcut(
        {
          tagName: 'BUTTON',
          closest: (sel: string) => (sel.includes('button') ? {} : null),
        } as unknown as EventTarget,
        emptyDoc
      )
    ).toBe(true)
    expect(
      shouldIgnoreGlobalShortcut(
        {
          tagName: 'BODY',
          closest: () => null,
        } as unknown as EventTarget,
        emptyDoc
      )
    ).toBe(false)

    const openDialogDoc = { querySelector: () => ({}) as Element }
    expect(isOverlayOpen(openDialogDoc)).toBe(true)
    expect(
      shouldIgnoreGlobalShortcut(
        { tagName: 'BODY', closest: () => null } as unknown as EventTarget,
        openDialogDoc
      )
    ).toBe(true)
  })

  it('allows only safe same-origin relative redirects', () => {
    expect(resolveSafeRedirect('/routes/plex')).toBe('/routes/plex')
    expect(resolveSafeRedirect('/config/config/config.yml?section=autocert')).toBe(
      '/config/config/config.yml?section=autocert'
    )
    expect(resolveSafeRedirect('https://evil.example/phish')).toBe('/')
    expect(resolveSafeRedirect('//evil.example/phish')).toBe('/')
    expect(resolveSafeRedirect('/login')).toBe('/')
    expect(resolveSafeRedirect('')).toBe('/')
    expect(resolveSafeRedirect(null)).toBe('/')
  })
})

