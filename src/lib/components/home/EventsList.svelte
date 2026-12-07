<script lang="ts">
  import { Activity, ChevronDown, ChevronUp } from '@lucide/svelte'
  import { i18n } from '@/i18n/index.svelte'
  import { EventListBuffer, getAdaptiveRelTimeIntervalMs } from '@/lib/event-list-buffer'
  import { formatRelTime } from '@/lib/format'
  import { Badge, Skeleton } from '@/lib/ui'
  import { cn } from '@/lib/utils'
  import { viewport } from '@/lib/viewport.svelte'
  import { wsManager } from '@/lib/ws-manager.svelte'
  import {
    isHomeEvent,
    parseEventTimestampMs,
    presentHomeEvent,
    type EventTone,
    type HomeEvent,
  } from './events'

  let events = $state<HomeEvent[]>([])
  let connectedOnce = $state(false)
  let nowTick = $state(Date.now())

  let mobileExpanded = $state(false)
  let dragStartY = $state<number | null>(null)
  let dragDeltaY = $state(0)
  let didDrag = false

  $effect(() => {
    const buffer = new EventListBuffer<HomeEvent>({
      maxSize: 100,
      flushIntervalMs: 150,
      onFlush: (next) => {
        events = [...next]
      },
    })

    const sub = wsManager.subscribe<unknown>({
      endpoint: '/events',
      deduplicate: false,
      onOpen: () => {
        connectedOnce = true
      },
      onMessage: (payload) => {
        connectedOnce = true
        if (isHomeEvent(payload)) {
          buffer.push(payload)
        }
      },
    })

    return () => {
      sub.unsubscribe()
      buffer.destroy()
    }
  })

  $effect(() => {
    if (events.length === 0) return
    const now = nowTick
    let minInterval = 600_000
    for (const ev of events) {
      const nextInterval = getAdaptiveRelTimeIntervalMs(ev.timestamp, now)
      if (nextInterval < minInterval) {
        minInterval = nextInterval
        if (minInterval === 1000) break
      }
    }
    const timer = setTimeout(() => {
      nowTick = Date.now()
    }, minInterval)
    return () => clearTimeout(timer)
  })

  $effect(() => {
    if (viewport.isLg && mobileExpanded) {
      mobileExpanded = false
    }
  })

  function handlePointerDown(event: PointerEvent) {
    if (viewport.isLg) return
    dragStartY = event.clientY
    dragDeltaY = 0
    didDrag = false
    ;(event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId)
  }

  function handlePointerMove(event: PointerEvent) {
    if (dragStartY === null) return
    const delta = event.clientY - dragStartY
    dragDeltaY = delta
    if (Math.abs(delta) >= 20) {
      didDrag = true
    }
  }

  function handlePointerEnd() {
    if (dragStartY === null) return
    const delta = dragDeltaY
    dragStartY = null
    dragDeltaY = 0

    if (!mobileExpanded && delta < -20) {
      didDrag = true
      mobileExpanded = true
    } else if (mobileExpanded && delta > 28) {
      didDrag = true
      mobileExpanded = false
    } else {
      didDrag = false
    }
  }

  function handleHeaderClick() {
    if (viewport.isLg) return
    if (didDrag) {
      didDrag = false
      return
    }
    mobileExpanded = !mobileExpanded
  }

  function toneToBadgeVariant(tone: EventTone) {
    switch (tone) {
      case 'success':
        return 'success' as const
      case 'destructive':
        return 'destructive' as const
      case 'warning':
        return 'warning' as const
      case 'info':
        return 'info' as const
      default:
        return 'muted' as const
    }
  }

  const latestEvent = $derived(events[0] ? presentHomeEvent(events[0]) : null)

  function formatIsoDatetime(ts: string | number): string | undefined {
    const ms = parseEventTimestampMs(ts)
    return Number.isFinite(ms) ? new Date(ms).toISOString() : undefined
  }
</script>

{#if !viewport.isLg && mobileExpanded}
  <button
    type="button"
    aria-label={i18n.t('home.events.collapse')}
    onclick={() => {
      mobileExpanded = false
    }}
    class="fixed inset-0 z-20 bg-black/40 backdrop-blur-[1px]"
  ></button>
{/if}

<aside
  aria-label={i18n.t('home.events.title')}
  class={cn(
    'flex flex-col border-border bg-card text-card-foreground shadow-xs',
    viewport.isLg
      ? 'h-full min-h-0 rounded-lg border'
      : 'fixed inset-x-0 bottom-0 z-30 rounded-t-xl border-t shadow-xl transition-[height] duration-200'
  )}
  style:height={!viewport.isLg ? (mobileExpanded ? '65svh' : '56px') : undefined}
>
  {#if viewport.isLg}
    <div class="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-border px-3.5">
      <div class="flex min-w-0 items-center gap-2">
        <Activity class="h-4 w-4 shrink-0 text-primary" />
        <h2 class="text-sm font-semibold leading-none">{i18n.t('home.events.title')}</h2>
        <span
          class="rounded-full bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground tabular-nums"
        >
          {events.length}
        </span>
      </div>
    </div>
  {:else}
    <button
      type="button"
      aria-expanded={mobileExpanded}
      onclick={handleHeaderClick}
      onpointerdown={handlePointerDown}
      onpointermove={handlePointerMove}
      onpointerup={handlePointerEnd}
      onpointercancel={handlePointerEnd}
      class={cn(
        'flex h-14 w-full shrink-0 touch-none items-center justify-between gap-2 border-border px-3.5 text-left select-none cursor-pointer',
        mobileExpanded && 'border-b'
      )}
    >
      <div class="flex min-w-0 flex-1 items-center gap-2">
        <Activity class="h-4 w-4 shrink-0 text-primary" />
        <div class="min-w-0 flex-1">
          <div class="flex items-center gap-2">
            <h2 class="text-sm font-semibold leading-none">{i18n.t('home.events.title')}</h2>
            <span
              class="rounded-full bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground tabular-nums"
            >
              {events.length}
            </span>
          </div>
          {#if !mobileExpanded && latestEvent}
            <p class="mt-0.5 truncate text-xs text-muted-foreground">
              {latestEvent.title}{latestEvent.detail ? ' — ' + latestEvent.detail : ''}
            </p>
          {/if}
        </div>
      </div>
      <span
        class="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground"
      >
        {#if mobileExpanded}
          <ChevronDown class="h-4 w-4" />
        {:else}
          <ChevronUp class="h-4 w-4" />
        {/if}
      </span>
    </button>
  {/if}

  {#if viewport.isLg || mobileExpanded}
    <div class="min-h-0 flex-1 overflow-y-auto p-2.5">
      {#if !connectedOnce && events.length === 0}
        {#if wsManager.status === 'offline'}
          <div
            class="flex h-full min-h-32 flex-col items-center justify-center gap-1.5 text-center text-xs text-muted-foreground"
          >
            <Activity class="h-5 w-5 opacity-50" />
            <p>{i18n.t('home.events.offline')}</p>
          </div>
        {:else}
          <div class="space-y-2">
            {#each [1, 2, 3, 4] as idx (idx)}
              <Skeleton class="h-14 w-full" />
            {/each}
          </div>
        {/if}
      {:else if events.length === 0}
        <div
          class="flex h-full min-h-32 flex-col items-center justify-center gap-1.5 text-center text-xs text-muted-foreground"
        >
          <Activity class="h-5 w-5 opacity-50" />
          <p>{i18n.t('home.events.empty')}</p>
        </div>
      {:else}
        <ul class="space-y-1.5">
          {#each events as ev (ev.uuid)}
            {@const item = presentHomeEvent(ev)}
            <li
              class={cn(
                'rounded-md border px-2.5 py-2 text-xs transition-colors',
                item.tone === 'destructive'
                  ? 'border-destructive/30 bg-destructive/5'
                  : 'border-border/70 bg-background/60'
              )}
            >
              <div class="flex items-start justify-between gap-2">
                <div class="min-w-0 flex-1">
                  <div class="flex flex-wrap items-center gap-1.5">
                    <Badge variant={toneToBadgeVariant(item.tone)} class="px-1.5 py-0 text-[10px]">
                      {item.badge}
                    </Badge>
                    {#if item.routeAlias}
                      <!-- eslint-disable svelte/no-navigation-without-resolve -->
                      <a
                        href="/routes/{encodeURIComponent(item.routeAlias)}"
                        class="truncate font-medium text-foreground hover:text-primary hover:underline"
                      >
                        {item.title}
                      </a>
                      <!-- eslint-enable svelte/no-navigation-without-resolve -->
                    {:else}
                      <span class="truncate font-medium text-foreground">{item.title}</span>
                    {/if}
                  </div>
                  {#if item.detail}
                    <p class="mt-1 break-words text-[11px] leading-snug text-muted-foreground">
                      {item.detail}
                    </p>
                  {/if}
                </div>
                <time
                  class="shrink-0 text-[10px] text-muted-foreground tabular-nums whitespace-nowrap"
                  datetime={formatIsoDatetime(ev.timestamp)}
                >
                  {formatRelTime(ev.timestamp, nowTick, i18n.locale)}
                </time>
              </div>
            </li>
          {/each}
        </ul>
      {/if}
    </div>
  {/if}
</aside>

