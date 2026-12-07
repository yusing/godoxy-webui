<script module lang="ts">
  export type LogStreamStatus = 'connecting' | 'connected' | 'offline'
</script>

<script lang="ts">
  import { untrack } from 'svelte'
  import { ArrowDown, ArrowUp, Maximize2, Minimize2, Terminal as TerminalIcon } from '@lucide/svelte'
  import type { Terminal } from '@xterm/xterm'
  import type { FitAddon } from '@xterm/addon-fit'
  import { i18n } from '@/i18n/index.svelte'
  import { formatLineForTerminal, resolveForegroundColorAsync } from '@/lib/log-utils'
  import { createPref } from '@/lib/persisted.svelte'
  import { themeController } from '@/lib/theme.svelte'
  import { Badge, Button, Skeleton, Switch } from '@/lib/ui'
  import { cn } from '@/lib/utils'

  interface Props {
    /** Container name, or Proxmox guest/node label. */
    title: string
    /** Image reference, tailed files, or journal services. */
    sourceBadge: string
    status: LogStreamStatus
    /**
     * Raw log lines to show. Replacing the array resets the terminal. Live callers leave this
     * unset and stream through `write()` so the scrollback is not held twice.
     */
    lines?: string[]
  }

  let { title, sourceBadge, status, lines }: Props = $props()

  const autoScrollPref = createPref('routes.logsAutoScroll')

  let termContainerEl = $state<HTMLDivElement | null>(null)
  let maximized = $state(false)
  let hasReceivedLine = $state(false)
  let isNearBottom = $state(true)
  let hasScrollableBuffer = $state(false)

  let terminalInstance: Terminal | null = null
  let fitAddonInstance: FitAddon | null = null
  // Lines received before the terminal finishes loading wait here until the next flush.
  let pendingChunks: string[] = []

  const connected = $derived(status === 'connected')
  const streamError = $derived(status === 'offline')

  /** Appends raw log lines (no trailing newline) to the terminal. */
  export function write(rawLines: readonly string[]) {
    if (rawLines.length === 0) return
    hasReceivedLine = true
    for (const line of rawLines) {
      pendingChunks.push(formatLineForTerminal(line) + '\r\n')
    }
  }

  /** Drops all written and pending lines, e.g. when the stream source changes. */
  export function clear() {
    pendingChunks = []
    hasReceivedLine = false
    terminalInstance?.reset()
    if (terminalInstance) updateScrollPosition(terminalInstance)
  }

  $effect(() => {
    const next = lines
    if (next === undefined) return
    untrack(() => {
      clear()
      write(next)
    })
  })

  function readCssBackground(): string {
    if (typeof document === 'undefined' || typeof getComputedStyle !== 'function') {
      return '#18181b'
    }
    return (
      getComputedStyle(document.documentElement).getPropertyValue('--xterm-background').trim() ||
      '#18181b'
    )
  }

  function updateScrollPosition(term: Terminal) {
    const buf = term.buffer.active
    const totalLines = buf.length
    const viewportLines = term.rows
    const viewportY = buf.viewportY
    hasScrollableBuffer = totalLines > viewportLines + 1
    isNearBottom = viewportY >= (totalLines - viewportLines) / 2
  }

  async function applyTerminalTheme(term: Terminal) {
    const foreground = await resolveForegroundColorAsync()
    const background = readCssBackground()
    term.options.theme = {
      foreground,
      background,
      cursor: foreground,
    }
  }

  $effect(() => {
    const el = termContainerEl
    if (!el) return

    let disposed = false
    let flushTimer: ReturnType<typeof setInterval> | null = null
    let resizeObserver: ResizeObserver | null = null
    const touchAbort = new AbortController()

    void (async () => {
      const [
        { Terminal: XTerm },
        { FitAddon: XFitAddon },
        { WebFontsAddon },
        { WebLinksAddon },
      ] = await Promise.all([
        import('@xterm/xterm'),
        import('@xterm/addon-fit'),
        import('@xterm/addon-web-fonts'),
        import('@xterm/addon-web-links'),
        import('@xterm/xterm/css/xterm.css'),
      ])

      if (disposed) return

      const foreground = await resolveForegroundColorAsync()
      const background = readCssBackground()
      if (disposed) return

      const term = new XTerm({
        convertEol: true,
        disableStdin: true,
        cursorBlink: false,
        scrollback: 5000,
        fontFamily: '"Cascadia Code Variable", "Geist Mono Variable", ui-monospace, monospace',
        fontSize: 12,
        lineHeight: 1.35,
        theme: {
          foreground,
          background,
          cursor: foreground,
        },
      })

      const fitAddon = new XFitAddon()
      term.loadAddon(fitAddon)
      term.loadAddon(new WebLinksAddon())
      try {
        const webFonts = new WebFontsAddon()
        term.loadAddon(webFonts)
        await webFonts.loadFonts(['Cascadia Code Variable']).catch(() => {})
      } catch {
        // fallback gracefully if font API unavailable
      }

      if (disposed) {
        term.dispose()
        return
      }

      term.open(el)
      fitAddon.fit()
      terminalInstance = term
      fitAddonInstance = fitAddon

      term.onScroll(() => updateScrollPosition(term))
      term.onWriteParsed(() => updateScrollPosition(term))

      // Mobile touch scroll support
      let lastY = 0
      let carry = 0
      const listenerOpts = { passive: false, capture: true, signal: touchAbort.signal }
      el.addEventListener(
        'touchstart',
        (e: TouchEvent) => {
          if (e.touches.length !== 1) return
          lastY = e.touches[0]!.clientY
          carry = 0
        },
        listenerOpts
      )
      el.addEventListener(
        'touchmove',
        (e: TouchEvent) => {
          if (e.touches.length !== 1) return
          const currentY = e.touches[0]!.clientY
          const deltaY = lastY - currentY
          lastY = currentY
          carry += deltaY / 4
          const lineDelta = Math.trunc(carry)
          if (lineDelta !== 0) {
            term.scrollLines(lineDelta)
            carry -= lineDelta
          }
          e.preventDefault()
          e.stopPropagation()
        },
        listenerOpts
      )
      el.addEventListener(
        'touchend',
        () => {
          carry = 0
        },
        listenerOpts
      )

      if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(() => {
          try {
            fitAddon.fit()
            updateScrollPosition(term)
          } catch {
            // ignore fit errors during hidden transitions
          }
        })
        resizeObserver.observe(el)
      }

      flushTimer = setInterval(() => {
        if (pendingChunks.length === 0) return
        const payload = pendingChunks.splice(0, pendingChunks.length).join('')
        term.write(payload, () => {
          if (autoScrollPref.value) {
            term.scrollToBottom()
          }
          updateScrollPosition(term)
        })
      }, 75)
    })()

    return () => {
      disposed = true
      touchAbort.abort()
      if (flushTimer) clearInterval(flushTimer)
      resizeObserver?.disconnect()
      terminalInstance?.dispose()
      terminalInstance = null
      fitAddonInstance = null
    }
  })

  // Re-apply theme colors whenever resolvedTheme changes
  $effect(() => {
    const activeTheme = themeController.resolvedTheme
    if (activeTheme && terminalInstance) {
      void applyTerminalTheme(terminalInstance)
    }
  })

  // Re-fit when toggling fullscreen overlay
  $effect(() => {
    const isMaximized = maximized
    if (isMaximized !== undefined && fitAddonInstance) {
      requestAnimationFrame(() => {
        try {
          fitAddonInstance?.fit()
          if (terminalInstance) updateScrollPosition(terminalInstance)
        } catch {
          // ignore
        }
      })
    }
  })

  $effect(() => {
    return () => {
      autoScrollPref.destroy()
    }
  })

  function handleWindowKeydown(event: KeyboardEvent) {
    if (maximized && event.key === 'Escape') {
      event.preventDefault()
      maximized = false
    }
  }

  function handleScrollJump() {
    if (!terminalInstance) return
    if (isNearBottom) {
      terminalInstance.scrollToTop()
    } else {
      terminalInstance.scrollToBottom()
    }
    updateScrollPosition(terminalInstance)
  }
</script>

<svelte:window onkeydown={handleWindowKeydown} />

<div
  class={cn(
    'flex flex-col overflow-hidden rounded-lg border border-border bg-card shadow-xs',
    maximized ? 'fixed inset-3 z-50 shadow-2xl' : 'h-80'
  )}
>
  <div class="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3.5 py-2">
    <div class="flex min-w-0 items-center gap-2">
      <TerminalIcon class="h-4 w-4 shrink-0 text-primary" />
      <span class="truncate text-xs font-semibold text-foreground">{title}</span>
      <Badge variant="muted" class="max-w-48 truncate font-mono text-[10px]">
        {sourceBadge}
      </Badge>
      <span class="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
        <span
          aria-hidden="true"
          class={cn(
            'h-2 w-2 shrink-0 rounded-full',
            connected
              ? 'bg-tone-running'
              : streamError
                ? 'bg-destructive'
                : 'bg-muted-foreground/40'
          )}
        ></span>
        <span class="sr-only sm:not-sr-only">
          {connected
            ? i18n.t('status.connected')
            : streamError
              ? i18n.t('status.offline')
              : i18n.t('status.reconnecting')}
        </span>
      </span>
    </div>

    <div class="flex items-center gap-3">
      <label class="inline-flex items-center gap-1.5 text-xs text-muted-foreground select-none">
        <span>{i18n.t('routes.logs.autoScroll')}</span>
        <Switch
          checked={autoScrollPref.value}
          onCheckedChange={(checked) => {
            autoScrollPref.value = checked
            if (checked && terminalInstance) {
              terminalInstance.scrollToBottom()
            }
          }}
          ariaLabel={i18n.t('routes.logs.autoScroll')}
        />
      </label>

      <Button
        variant="ghost"
        size="icon-sm"
        onclick={() => {
          maximized = !maximized
        }}
        aria-label={maximized ? i18n.t('routes.logs.restore') : i18n.t('routes.logs.maximize')}
        title={maximized ? i18n.t('routes.logs.restore') : i18n.t('routes.logs.maximize')}
      >
        {#if maximized}
          <Minimize2 class="h-3.5 w-3.5" />
        {:else}
          <Maximize2 class="h-3.5 w-3.5" />
        {/if}
      </Button>
    </div>
  </div>

  <div class="relative min-h-0 flex-1 bg-xterm-background p-2">
    <div bind:this={termContainerEl} class="h-full w-full"></div>

    {#if !hasReceivedLine}
      <div
        class="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 p-4 text-center"
      >
        {#if streamError}
          <p class="rounded-md border border-destructive/40 bg-card/90 px-3 py-1.5 text-xs text-destructive">
            {i18n.t('routes.logs.connectionError')}
          </p>
        {:else if !connected}
          <div class="w-full max-w-md space-y-2 opacity-60">
            <Skeleton class="h-3.5 w-3/4" />
            <Skeleton class="h-3.5 w-5/6" />
            <Skeleton class="h-3.5 w-2/3" />
            <p class="pt-1 text-xs text-muted-foreground">{i18n.t('routes.logs.connecting')}</p>
          </div>
        {:else}
          <p class="text-xs text-muted-foreground">{i18n.t('routes.logs.empty')}</p>
        {/if}
      </div>
    {/if}

    {#if hasScrollableBuffer}
      <Button
        variant="secondary"
        size="icon-sm"
        onclick={handleScrollJump}
        aria-label={isNearBottom ? i18n.t('routes.logs.scrollTop') : i18n.t('routes.logs.scrollBottom')}
        title={isNearBottom ? i18n.t('routes.logs.scrollTop') : i18n.t('routes.logs.scrollBottom')}
        class="absolute right-4 bottom-4 z-10 h-8 w-8 rounded-full border border-border shadow-md"
      >
        {#if isNearBottom}
          <ArrowUp class="h-3.5 w-3.5" />
        {:else}
          <ArrowDown class="h-3.5 w-3.5" />
        {/if}
      </Button>
    {/if}
  </div>
</div>
