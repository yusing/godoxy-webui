<script lang="ts">
  import { untrack } from 'svelte'
  import { ArrowDown, ArrowUp, Maximize2, Minimize2, Terminal as TerminalIcon } from '@lucide/svelte'
  import type { Terminal } from '@xterm/xterm'
  import type { FitAddon } from '@xterm/addon-fit'
  import { i18n } from '@/i18n/index.svelte'
  import type { RouteWithPublicURLs } from '@/lib/api'
  import { formatLineForTerminal, resolveForegroundColorAsync } from '@/lib/log-utils'
  import { createPref } from '@/lib/persisted.svelte'
  import { themeController } from '@/lib/theme.svelte'
  import { Badge, Button, Skeleton, Switch } from '@/lib/ui'
  import { cn } from '@/lib/utils'
  import { wsManager, type WSQueryParams } from '@/lib/ws-manager.svelte'

  interface Props {
    route: RouteWithPublicURLs
  }

  let { route }: Props = $props()

  const autoScrollPref = createPref('routes.logsAutoScroll')

  let termContainerEl = $state<HTMLDivElement | null>(null)
  let maximized = $state(false)
  let connected = $state(false)
  let hasReceivedLine = $state(false)
  let streamError = $state(false)
  let isNearBottom = $state(true)
  let hasScrollableBuffer = $state(false)

  let terminalInstance: Terminal | null = null
  let fitAddonInstance: FitAddon | null = null

  const dockerId = $derived(route.container?.container_id?.trim() || '')
  const proxmoxNode = $derived(route.proxmox?.node?.trim() || '')
  const proxmoxVmid = $derived(route.proxmox?.vmid ?? 0)
  const proxmoxFilesKey = $derived(
    Array.isArray(route.proxmox?.files) ? route.proxmox.files.filter(Boolean).join('\0') : ''
  )
  const proxmoxServicesKey = $derived(
    Array.isArray(route.proxmox?.services) ? route.proxmox.services.filter(Boolean).join('\0') : ''
  )

  const streamKey = $derived.by<string | null>(() => {
    if (dockerId) return `docker:${dockerId}`
    if (proxmoxNode) {
      if (proxmoxFilesKey) return `pve-tail:${proxmoxNode}:${proxmoxVmid}:${proxmoxFilesKey}`
      return `pve-journal:${proxmoxNode}:${proxmoxVmid}:${proxmoxServicesKey}`
    }
    return null
  })

  const streamHeader = $derived.by(() => {
    if (dockerId) {
      const image = route.container?.image
      const imgLabel = image
        ? [image.author, image.name].filter(Boolean).join('/') + (image.tag ? ':' + image.tag : '')
        : 'docker'
      return {
        title: route.container?.container_name || route.alias,
        sourceBadge: imgLabel,
      }
    }
    if (proxmoxNode) {
      const hasVmid = typeof proxmoxVmid === 'number' && proxmoxVmid > 0
      const title = hasVmid
        ? `${route.proxmox?.vmname || 'LXC'} (${proxmoxVmid}) · ${proxmoxNode}`
        : proxmoxNode
      const files = proxmoxFilesKey ? proxmoxFilesKey.split('\0') : []
      if (files.length > 0) {
        return { title, sourceBadge: files.join(', ') }
      }
      const services = proxmoxServicesKey ? proxmoxServicesKey.split('\0') : []
      return {
        title,
        sourceBadge: services.length > 0 ? services.join(', ') : 'journalctl',
      }
    }
    return null
  })

  function buildStreamRequest(): { endpoint: string; query: WSQueryParams } | null {
    if (dockerId) {
      return {
        endpoint: `/docker/logs/${encodeURIComponent(dockerId)}`,
        query: { limit: 100 },
      }
    }
    if (proxmoxNode) {
      const hasVmid = typeof proxmoxVmid === 'number' && proxmoxVmid > 0
      const files = proxmoxFilesKey ? proxmoxFilesKey.split('\0') : []
      if (files.length > 0) {
        return {
          endpoint: '/proxmox/tail',
          query: {
            node: proxmoxNode,
            ...(hasVmid ? { vmid: proxmoxVmid } : {}),
            file: files,
            limit: 100,
          },
        }
      }
      const services = proxmoxServicesKey ? proxmoxServicesKey.split('\0') : []
      return {
        endpoint: '/proxmox/journalctl',
        query: {
          node: proxmoxNode,
          ...(hasVmid ? { vmid: proxmoxVmid } : {}),
          ...(services.length > 0 ? { service: services } : {}),
          limit: 100,
        },
      }
    }
    return null
  }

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
    const key = streamKey
    if (!el || !key) return

    const req = untrack(() => buildStreamRequest())
    if (!req) return

    let disposed = false
    let unsubWs: (() => void) | null = null
    let flushTimer: ReturnType<typeof setInterval> | null = null
    let resizeObserver: ResizeObserver | null = null
    const touchAbort = new AbortController()
    const pendingChunks: string[] = []

    connected = false
    hasReceivedLine = false
    streamError = false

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

      if (disposed || !el) return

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
          const lines = Math.trunc(carry)
          if (lines !== 0) {
            term.scrollLines(lines)
            carry -= lines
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

      const sub = wsManager.subscribe<string>({
        endpoint: req.endpoint,
        query: req.query,
        format: 'text',
        deduplicate: false,
        onOpen: () => {
          connected = true
          streamError = false
        },
        onError: () => {
          connected = false
          streamError = true
        },
        onClose: (event) => {
          connected = false
          if (!event.wasClean) {
            streamError = true
          }
        },
        onMessage: (raw) => {
          connected = true
          streamError = false
          const lines = raw.split('\n')
          for (let i = 0; i < lines.length; i += 1) {
            const line = lines[i]!
            if (i === lines.length - 1 && line === '') continue
            hasReceivedLine = true
            pendingChunks.push(formatLineForTerminal(line) + '\r\n')
          }
        },
      })
      unsubWs = sub.unsubscribe
    })()

    return () => {
      disposed = true
      connected = false
      touchAbort.abort()
      if (flushTimer) clearInterval(flushTimer)
      resizeObserver?.disconnect()
      unsubWs?.()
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

{#if streamHeader}
  <div
    class={cn(
      'flex flex-col overflow-hidden rounded-lg border border-border bg-card shadow-xs',
      maximized ? 'fixed inset-3 z-50 shadow-2xl' : 'h-80'
    )}
  >
    <div class="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3.5 py-2">
      <div class="flex min-w-0 items-center gap-2">
        <TerminalIcon class="h-4 w-4 shrink-0 text-primary" />
        <span class="truncate text-xs font-semibold text-foreground">{streamHeader.title}</span>
        <Badge variant="muted" class="max-w-48 truncate font-mono text-[10px]">
          {streamHeader.sourceBadge}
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
{/if}
