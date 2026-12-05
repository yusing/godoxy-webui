<script lang="ts">
  import { ArrowDown, ArrowUp, Maximize2, Minimize2, Terminal as TerminalIcon } from '@lucide/svelte'
  import type { Terminal } from '@xterm/xterm'
  import type { FitAddon } from '@xterm/addon-fit'
  import { i18n } from '@/i18n/index.svelte'
  import type { RouteWithPublicURLs } from '@/lib/api'
  import { formatLineForTerminal, resolveForegroundColorAsync } from '@/lib/log-utils'
  import { createPref } from '@/lib/persisted.svelte'
  import { themeController } from '@/lib/theme.svelte'
  import { Badge, Button, Switch } from '@/lib/ui'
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
  let isNearBottom = $state(true)
  let hasScrollableBuffer = $state(false)

  let terminalInstance: Terminal | null = null
  let fitAddonInstance: FitAddon | null = null

  const logStreamSpec = $derived.by<{
    endpoint: string
    query: WSQueryParams
    title: string
    sourceBadge: string
  } | null>(() => {
    const dockerId = route.container?.container_id?.trim()
    if (dockerId) {
      const image = route.container?.image
      const imgLabel = image
        ? [image.author, image.name].filter(Boolean).join('/') + (image.tag ? ':' + image.tag : '')
        : 'docker'
      return {
        endpoint: `/docker/logs/${encodeURIComponent(dockerId)}`,
        query: { limit: 100 },
        title: route.container?.container_name || route.alias,
        sourceBadge: imgLabel,
      }
    }

    const pve = route.proxmox
    if (pve?.node?.trim()) {
      const node = pve.node.trim()
      const hasVmid = typeof pve.vmid === 'number' && pve.vmid > 0
      const title = hasVmid
        ? `${pve.vmname || 'LXC'} (${pve.vmid}) · ${node}`
        : node

      const files = Array.isArray(pve.files) ? pve.files.filter(Boolean) : []
      if (files.length > 0) {
        return {
          endpoint: '/proxmox/tail',
          query: {
            node,
            ...(hasVmid ? { vmid: pve.vmid } : {}),
            file: files,
            limit: 100,
          },
          title,
          sourceBadge: files.join(', '),
        }
      }

      const services = Array.isArray(pve.services) ? pve.services.filter(Boolean) : []
      return {
        endpoint: '/proxmox/journalctl',
        query: {
          node,
          ...(hasVmid ? { vmid: pve.vmid } : {}),
          ...(services.length > 0 ? { service: services } : {}),
          limit: 100,
        },
        title,
        sourceBadge: services.length > 0 ? services.join(', ') : 'journalctl',
      }
    }

    return null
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
    const spec = logStreamSpec
    if (!el || !spec) return

    let disposed = false
    let unsubWs: (() => void) | null = null
    let flushTimer: ReturnType<typeof setInterval> | null = null
    let resizeObserver: ResizeObserver | null = null
    const pendingChunks: string[] = []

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
        endpoint: spec.endpoint,
        query: spec.query,
        format: 'text',
        deduplicate: false,
        onOpen: () => {
          connected = true
        },
        onClose: () => {
          connected = false
        },
        onMessage: (raw) => {
          connected = true
          const lines = raw.split('\n')
          for (let i = 0; i < lines.length; i += 1) {
            const line = lines[i]!
            if (i === lines.length - 1 && line === '') continue
            pendingChunks.push(formatLineForTerminal(line) + '\r\n')
          }
        },
      })
      unsubWs = sub.unsubscribe
    })()

    return () => {
      disposed = true
      connected = false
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

{#if logStreamSpec}
  <div
    class={cn(
      'flex flex-col overflow-hidden rounded-lg border border-border bg-card shadow-xs',
      maximized ? 'fixed inset-3 z-50 shadow-2xl' : 'h-80'
    )}
  >
    <div class="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3.5 py-2">
      <div class="flex min-w-0 items-center gap-2">
        <TerminalIcon class="h-4 w-4 shrink-0 text-primary" />
        <span class="truncate text-xs font-semibold text-foreground">{logStreamSpec.title}</span>
        <Badge variant="muted" class="max-w-48 truncate font-mono text-[10px]">
          {logStreamSpec.sourceBadge}
        </Badge>
        <span
          class={cn(
            'h-2 w-2 shrink-0 rounded-full',
            connected ? 'bg-tone-running' : 'bg-muted-foreground/40'
          )}
          title={connected ? i18n.t('status.connected') : i18n.t('status.reconnecting')}
        ></span>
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

