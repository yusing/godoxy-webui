<script lang="ts">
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
    type ChartUnit,
  } from './server-chart-utils'

  interface Props {
    agentName: string
    mode: SystemInfoAggregateMode
    period: MetricsPeriod
    title: string
    unit: ChartUnit
    temperatureUnit?: TemperatureUnit
    hideWhenEmpty?: boolean
    height?: number
  }

  let {
    agentName,
    mode,
    period,
    title,
    unit,
    temperatureUnit = 'celsius',
    hideWhenEmpty = false,
    height = 200,
  }: Props = $props()

  let rawEntries = $state<Record<string, unknown>[]>([])
  let loaded = $state(false)
  let containerEl = $state<HTMLDivElement | null>(null)
  let plotInstance: uPlot | null = null

  $effect(() => {
    const currentAgent = agentName
    const currentPeriod = period
    const currentMode = mode

    rawEntries = []
    loaded = false

    const sub = wsManager.subscribe<unknown>({
      endpoint: '/metrics/system_info',
      query: {
        period: currentPeriod,
        aggregate: currentMode,
        agent_name: currentAgent,
      },
      onMessage: (payload) => {
        const agg = unwrapSystemInfoAggregate(payload)
        rawEntries = agg.data
        loaded = true
      },
    })

    return () => {
      sub.unsubscribe()
    }
  })

  const isDark = $derived(themeController.resolvedTheme === 'dark')
  const chartData = $derived(
    extractAggregateSeries(rawEntries, {
      isDark,
      isTemperature: unit === 'temperature',
      temperatureUnit,
    })
  )

  function readTokenColor(varName: string, fallback: string): string {
    if (typeof document === 'undefined' || typeof getComputedStyle !== 'function') {
      return fallback
    }
    const raw = getComputedStyle(document.documentElement).getPropertyValue(varName).trim()
    return raw || fallback
  }

  $effect(() => {
    const el = containerEl
    const data = chartData
    const activePeriod = period
    const activeLocale = i18n.locale
    const activeUnit = unit
    const activeTempUnit = temperatureUnit
    const activeTheme = themeController.resolvedTheme

    if (!el || !data.hasData || !activeTheme) {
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

      plotInstance?.destroy()
      el.innerHTML = ''

      const singleSeries = data.series.length === 1
      const uSeries: uPlot.Series[] = [
        {},
        ...data.series.map((s) => ({
          label: s.key,
          stroke: s.color,
          width: 2,
          spanGaps: true,
          fill: singleSeries
            ? (u: uPlot) => {
                const grad = u.ctx.createLinearGradient(0, 0, 0, height)
                grad.addColorStop(0, `color-mix(in oklch, ${s.color} 28%, transparent)`)
                grad.addColorStop(1, 'transparent')
                return grad
              }
            : undefined,
          points: { show: data.timestamps.length <= 2 },
        })),
      ]

      const opts: uPlot.Options = {
        width,
        height,
        legend: { show: false },
        cursor: { drag: { x: false, y: false } },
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
              return [0, Math.max(1, (maxVal || 1) * 1.15)]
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
            size: 64,
            font: '11px "Geist Mono Variable", ui-monospace, monospace',
            values: (_u, vals) =>
              vals.map((v) => formatChartValue(v, activeUnit, activeTempUnit)),
          },
        ],
        series: uSeries,
      }

      const alignedData: uPlot.AlignedData = [
        data.timestamps,
        ...data.series.map((s) => s.values),
      ]

      const plot = new UPlot(opts, alignedData, el)
      plotInstance = plot

      if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver((entries) => {
          const entry = entries[0]
          if (entry && entry.contentRect.width > 0) {
            plot.setSize({ width: Math.floor(entry.contentRect.width), height })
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
    }
  })

  const shouldHide = $derived(hideWhenEmpty && loaded && !chartData.hasData)
</script>

{#if !shouldHide}
  <Card contentClass="p-3.5 sm:p-4">
    {#snippet header()}
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h3 class="text-xs font-semibold tracking-tight text-foreground">{title}</h3>
        {#if chartData.series.length > 0}
          <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] tabular-nums">
            {#each chartData.series as s (s.key)}
              <span class="inline-flex items-center gap-1.5 text-muted-foreground">
                <span
                  class="h-2 w-2 shrink-0 rounded-full"
                  style:background-color={s.color}
                ></span>
                <span class="max-w-28 truncate">{s.key}</span>
                {#if s.latest !== null}
                  <span class="font-mono font-semibold text-foreground">
                    {formatChartValue(s.latest, unit, temperatureUnit)}
                  </span>
                {/if}
              </span>
            {/each}
          </div>
        {/if}
      </div>
    {/snippet}

    {#if !loaded}
      <Skeleton class="h-[200px] w-full rounded-md" />
    {:else if !chartData.hasData}
      <div
        class="flex h-[200px] items-center justify-center rounded-md border border-dashed border-border text-xs text-muted-foreground"
      >
        {i18n.t('servers.charts.noData')}
      </div>
    {:else}
      <div bind:this={containerEl} class="w-full overflow-hidden"></div>
    {/if}
  </Card>
{/if}
