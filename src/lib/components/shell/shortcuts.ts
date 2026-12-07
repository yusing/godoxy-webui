export interface ShortcutTargetLike {
  tagName?: string
  isContentEditable?: boolean
  closest?: (selector: string) => unknown
}

const INTERACTIVE_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT'])

const OVERLAY_SELECTOR =
  '[role="dialog"], [role="alertdialog"], [data-state="open"][role="menu"], [data-state="open"][role="listbox"], [data-bits-menu-content][data-state="open"]'

export function isOverlayOpen(
  doc: Pick<Document, 'querySelector'> | undefined = typeof document !== 'undefined'
    ? document
    : undefined
): boolean {
  if (!doc || typeof doc.querySelector !== 'function') return false
  return doc.querySelector(OVERLAY_SELECTOR) !== null
}

export function shouldIgnoreGlobalShortcut(
  target: EventTarget | null,
  doc: Pick<Document, 'querySelector'> | undefined = typeof document !== 'undefined'
    ? document
    : undefined
): boolean {
  if (isOverlayOpen(doc)) {
    return true
  }
  if (!target || typeof target !== 'object') return false
  const el = target as ShortcutTargetLike

  if (el.tagName && INTERACTIVE_TAGS.has(el.tagName.toUpperCase())) {
    return true
  }
  if (el.isContentEditable) {
    return true
  }
  if (typeof el.closest === 'function') {
    if (
      el.closest(
        '[contenteditable="true"], .cm-editor, .xterm, [role="menu"], [role="listbox"], [role="dialog"], [role="alertdialog"], [role="tab"], [role="combobox"], button, a'
      )
    ) {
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
