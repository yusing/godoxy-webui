export interface ShortcutTargetLike {
  tagName?: string
  isContentEditable?: boolean
  closest?: (selector: string) => unknown
}

const INTERACTIVE_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT'])

export function shouldIgnoreGlobalShortcut(target: EventTarget | null): boolean {
  if (!target || typeof target !== 'object') return false
  const el = target as ShortcutTargetLike

  if (el.tagName && INTERACTIVE_TAGS.has(el.tagName.toUpperCase())) {
    return true
  }
  if (el.isContentEditable) {
    return true
  }
  if (typeof el.closest === 'function') {
    if (el.closest('[contenteditable="true"], .cm-editor, .xterm')) {
      return true
    }
  }
  return false
}

export function resolveSafeRedirect(raw: string | null | undefined, fallback = '/'): string {
  if (!raw) return fallback
  const trimmed = raw.trim()
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.startsWith('/\\')) {
    return fallback
  }
  if (trimmed === '/login' || trimmed.startsWith('/login?')) {
    return fallback
  }
  return trimmed
}

