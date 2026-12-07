<script lang="ts">
  import { untrack } from 'svelte'
  import type uPlot from 'uplot'
  import { i18n } from '@/i18n/index.svelte'
  import type { SystemInfoAggregateMode } from '@/lib/api'
  import type { MetricsPeriod, TemperatureUnit } from '@/lib/persisted.svelte'
  import { unwrapSystemInfoAggregate } from '@/lib/stats-utils'
  import { themeController } from '@/lib/theme.svelte'
  import { Card, Skeleton } from '@/lib/ui'
  import { wsManager } from '@/lib/ws-manager.svelte'
  import {
    extractAggregateSeries,
    formatChartAxisTime,
    formatChartValue,
    mergeAggregateEntries,
    type ChartUnit,
  } from './server-chart-utils'
  import { fitAxisToLabels, fitLastXLabel } from '@/lib/uplot-axis'

  interface Props {
    agentName: string
    mode: SystemInfoAggregateMode
    secondaryMode?: SystemInfoAggregateMode
    primaryPrefix?: string
    secondaryPrefix?: string
    period: MetricsPeriod
    title: string
    unit: ChartUnit
    temperatureUnit?: TemperatureUnit
    hideWhenEmpty?: boolean
    height?: number
    class?: string
  }

  let {
    agentName,
    mode,
    secondaryMode,
    primaryPrefix = '',
    secondaryPrefix = '',
    period,
    title,
    unit,
    temperatureUnit = 'celsius',
    hideWhenEmpty = false,
    height = 200,
    class: className = '',
  }: Props = $props()

  let primaryEntries = $state<Record<string, unknown>[]>([])
  let secondaryEntries = $state<Record<string, unknown>[]>([])
  let primaryLoaded = $state(false)
  let secondaryLoaded = $state(false)
  let primaryFailed = $state(false)
  let secondaryFailed = $state(false)
  let containerEl = $state<HTMLDivElement | null>(null)
  let plotInstance: uPlot | null = null
  let hoverTime = $state<string | null>(null)
  let hoverValues = $state<Record<string, number | null>>({})

  $effect(() => {
    const currentAgent = agentName
    const currentPeriod = period
    const currentMode = mode
    const currentSecondary = secondaryMode

    primaryEntries = []
    secondaryEntries = []
    primaryLoaded = false
    secondaryLoaded = !currentSecondary
    primaryFailed = false
    secondaryFailed = false
    hoverTime = null
    hoverValues = {}

    const subs = [
      wsManager.subscribe<unknown>({
        endpoint: '/metrics/system_info',
        query: {
          period: currentPeriod,
          aggregate: currentMode,
          agent_name: currentAgent,
          interval: '3s',
        },
        onError: () => {
          primaryFailed = true
        },
        onClose: (event) => {
          if (!primaryLoaded && !event.wasClean) {
            primaryFailed = true
          }
        },
        onMessage: (payload) => {
          const agg = unwrapSystemInfoAggregate(payload)
          primaryEntries = agg.data
          primaryLoaded = true
          primaryFailed = false
        },
      }),
    ]

    if (currentSecondary) {
      subs.push(
        wsManager.subscribe<unknown>({
          endpoint: '/metrics/system_info',
          query: {
            period: currentPeriod,
            aggregate: currentSecondary,
            agent_name: currentAgent,
            interval: '3s',
          },
          onError: () => {
            secondaryFailed = true
          },
          onClose: (event) => {
            if (!secondaryLoaded && !event.wasClean) {
              secondaryFailed = true
            }
          },
          onMessage: (payload) => {
            const agg = unwrapSystemInfoAggregate(payload)
            secondaryEntries = agg.data
            secondaryLoaded = true
            secondaryFailed = false
          },
        })
      )
    }

    return () => {
      for (const sub of subs) sub.unsubscribe()
    }
  })

  const loaded = $derived(primaryLoaded || (Boolean(secondaryMode) && secondaryLoaded))
  const wsFailed = $derived(primaryFailed && (!secondaryMode || secondaryFailed))
  const rawEntries = $derived(
    secondaryMode
      ? mergeAggregateEntries(primaryEntries, secondaryEntries, primaryPrefix, secondaryPrefix)
      : primaryEntries
  )

  const isDark = $derived(themeController.resolvedTheme === 'dark')
  const chartData = $derived(
    extractAggregateSeries(rawEntries, {
      isDark,
      isTemperature: unit === 'temperature',
      temperatureUnit,
    })
  )
  const seriesSignature = $derived(
    chartData.series.map((s) => `${s.key}:${s.color}`).join('|')
  )

  function readTokenColor(varName: string, fallback: string): string {
    if (typeof document === 'undefined' || typeof getComputedStyle !== 'function') {
      return fallback
    }
    const raw = getComputedStyle(document.documentElement).getPropertyValue(varName).trim()
    return raw || fallback
  }

  // Create chart instance only when mount target, theme, period, unit, locale, or series keys change
  $effect(() => {
    const el = containerEl
    const sig = seriesSignature
    const activePeriod = period
    const activeLocale = i18n.locale
    const activeUnit = unit
    const activeTempUnit = temperatureUnit
    const activeTheme = themeController.resolvedTheme
    const activeHeight = height

    if (!el || !sig || !activeTheme) {
      plotInstance?.destroy()
      plotInstance = null
      hoverTime = null
      hoverValues = {}
      return
    }

    const data = untrack(() => chartData)
    if (!data.hasData) {
      plotInstance?.destroy()
      plotInstance = null
      return
    }

    let disposed = false
    let resizeObserver: ResizeObserver | null = null

    void (async () => {
      const [{ default: UPlot }] = await Promise.all([
        import('uplot'),
        import('uplot/dist/uPlot.min.css'),
      ])
      if (disposed || !el) return

      const textColor = readTokenColor('--muted-foreground', '#71717a')
      const gridColor = readTokenColor('--border', '#27272a')
      const width = Math.max(240, el.clientWidth || 320)
      const latestData = untrack(() => chartData)

      plotInstance?.destroy()
      el.innerHTML = ''

      const singleSeries = latestData.series.length === 1
      const seriesKeys = latestData.series.map((s) => s.key)
      const uSeries: uPlot.Series[] = [
        {},
        ...latestData.series.map((s) => ({
          label: s.key,
          stroke: s.color,
          width: 2,
          spanGaps: true,
          fill: singleSeries
            ? (u: uPlot) => {
                const grad = u.ctx.createLinearGradient(0, 0, 0, activeHeight)
                grad.addColorStop(0, `color-mix(in oklch, ${s.color} 28%, transparent)`)
                grad.addColorStop(1, 'transparent')
                return grad
              }
            : undefined,
          points: { show: () => (plotInstance?.data[0]?.length ?? latestData.timestamps.length) <= 2 },
        })),
      ]

      const opts: uPlot.Options = {
        width,
        height: activeHeight,
        legend: { show: false },
        padding: [
          12,
          fitLastXLabel((v) => formatChartAxisTime(v, activePeriod, activeLocale)),
          null,
          null,
        ],
        cursor: { drag: { x: false, y: false } },
        hooks: {
          setCursor: [
            (u) => {
              const idx = u.cursor.idx
              if (idx === null || idx === undefined || idx < 0) {
                hoverTime = null
                hoverValues = {}
                return
              }
              const ts = u.data[0]?.[idx]
              if (typeof ts === 'number') {
                hoverTime = formatChartAxisTime(ts, activePeriod, activeLocale)
              }
              const nextVals: Record<string, number | null> = {}
              for (let i = 0; i < seriesKeys.length; i += 1) {
                const v = u.data[i + 1]?.[idx]
                nextVals[seriesKeys[i]!] = typeof v === 'number' && Number.isFinite(v) ? v : null
              }
              hoverValues = nextVals
            },
          ],
        },
        scales: {
          x: { time: true },
          y: {
            auto: true,
            range: (_u, minVal, maxVal) => {
              if (activeUnit === 'percent') {
                const upper = Math.min(100, Math.max(10, Math.ceil((maxVal || 10) * 1.15)))
                return [0, upper]
              }
              if (activeUnit === 'temperature') {
                const lo = Math.floor((minVal || 0) - 2)
                const hi = Math.ceil((maxVal || 10) + 2)
                return [lo, Math.max(lo + 5, hi)]
              }
              if (activeUnit === 'iops') {
                return [0, Math.max(4, Math.ceil((maxVal || 0) * 1.15))]
              }
              return [0, Math.max(1024, (maxVal || 0) * 1.15)]
            },
          },
        },
        axes: [
          {
            stroke: textColor,
            grid: { stroke: gridColor, width: 1 },
            ticks: { stroke: gridColor, width: 1 },
            font: '11px "Geist Mono Variable", ui-monospace, monospace',
            values: (_u, vals) =>
              vals.map((v) => formatChartAxisTime(v, activePeriod, activeLocale)),
          },
          {
            stroke: textColor,
            grid: { stroke: gridColor, width: 1 },
            ticks: { stroke: gridColor, width: 1 },
            size: fitAxisToLabels,
            font: '11px "Geist Mono Variable", ui-monospace, monospace',
            values: (_u, vals) =>
              vals.map((v) => formatChartValue(v, activeUnit, activeTempUnit)),
          },
        ],
        series: uSeries,
      }

      const alignedData: uPlot.AlignedData = [
        latestData.timestamps,
        ...latestData.series.map((s) => s.values),
      ]

      const plot = new UPlot(opts, alignedData, el)
      plotInstance = plot

      if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver((entries) => {
          const entry = entries[0]
          if (entry && entry.contentRect.width > 0) {
            plot.setSize({ width: Math.floor(entry.contentRect.width), height: activeHeight })
          }
        })
        resizeObserver.observe(el)
      }
    })()

    return () => {
      disposed = true
      resizeObserver?.disconnect()
      plotInstance?.destroy()
      plotInstance = null
      hoverTime = null
      hoverValues = {}
    }
  })

  // Update uPlot data in-place without destroying the chart instance
  $effect(() => {
    const data = chartData
    if (plotInstance && data.hasData) {
      plotInstance.setData([data.timestamps, ...data.series.map((s) => s.values)])
    }
  })

  const shouldHide = $derived(hideWhenEmpty && loaded && !chartData.hasData)
</script>

{#if !shouldHide}
  <Card contentClass="p-3.5 sm:p-4" class={className}>
    {#snippet header()}
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <h3 class="text-xs font-semibold tracking-tight text-foreground">{title}</h3>
          {#if hoverTime}
            <span class="font-mono text-[11px] text-primary tabular-nums">{hoverTime}</span>
          {/if}
        </div>
        {#if chartData.series.length > 0}
          <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] tabular-nums">
            {#each chartData.series as s (s.key)}
              {@const displayVal = hoverTime ? (hoverValues[s.key] ?? s.latest) : s.latest}
              <span class="inline-flex items-center gap-1.5 text-muted-foreground">
                <span
                  class="h-2 w-2 shrink-0 rounded-full"
                  style:background-color={s.color}
                ></span>
                <span class="max-w-28 truncate" title={s.key}>{s.key}</span>
                {#if displayVal !== null}
                  <span class="font-mono font-semibold text-foreground">
                    {formatChartValue(displayVal, unit, temperatureUnit)}
                  </span>
                {/if}
              </span>
            {/each}
          </div>
        {/if}
      </div>
    {/snippet}

    {#if !loaded && wsFailed}
      <div
        class="flex h-[200px] items-center justify-center text-xs text-muted-foreground"
      >
        {i18n.t('servers.charts.unavailable')}
      </div>
    {:else if !loaded}
      <Skeleton class="h-[200px] w-full rounded-md" />
    {:else if !chartData.hasData}
      <div
        class="flex h-[200px] items-center justify-center text-xs text-muted-foreground"
      >
        {i18n.t('servers.charts.noData')}
      </div>
    {:else}
      <div bind:this={containerEl} class="w-full overflow-hidden"></div>
    {/if}
  </Card>
{/if}
