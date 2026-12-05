export interface BfcacheWindowLike {
  addEventListener: (type: 'pageshow', listener: (event: PageTransitionEvent) => void) => void
  removeEventListener: (type: 'pageshow', listener: (event: PageTransitionEvent) => void) => void
  location: {
    reload: () => void
  }
}

export function installBfcacheReload(
  win: BfcacheWindowLike | undefined = typeof window !== 'undefined' ? window : undefined
): () => void {
  if (!win) {
    return () => {}
  }

  const onPageShow = (event: PageTransitionEvent) => {
    if (event.persisted) {
      win.location.reload()
    }
  }

  win.addEventListener('pageshow', onPageShow)
  return () => {
    win.removeEventListener('pageshow', onPageShow)
  }
}
