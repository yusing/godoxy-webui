<script lang="ts">
  import { untrack } from 'svelte'
  import type uPlot from 'uplot'
  import { i18n } from '@/i18n/index.svelte'
  import type { RouteStatus } from '@/lib/api'
  import { formatPercent } from '@/lib/format'
  import { themeController } from '@/lib/theme.svelte'
  import { fitAxisToLabels } from '@/lib/uplot-axis'

  interface Props {
    statuses?: RouteStatus[]
    /** Uptime ratio (0-1) over the same period as `statuses`; shown beside the latency stats. */
    uptimeRatio?: number | null
    height?: number
  }

  let { statuses = [], uptimeRatio = null, height = 190 }: Props = $props()

  let containerEl = $state<HTMLDivElement | null>(null)
  let plotInstance: uPlot | null = null
  let hoverSample = $state<{ time: string; latency: number } | null>(null)

  const seriesData = $derived.by(() => {
    const valid = statuses
      .filter((s) => Number.isFinite(s.timestamp) && Number.isFinite(s.latency))
      .toSorted((a, b) => a.timestamp - b.timestamp)

    const timestamps: number[] = []
    const latencies: number[] = []
    let min = Infinity
    let max = -Infinity
    let sum = 0

    for (const item of valid) {
      const tsSec = item.timestamp > 1e12 ? Math.floor(item.timestamp / 1000) : item.timestamp
      timestamps.push(tsSec)
      latencies.push(item.latency)
      if (item.latency < min) min = item.latency
      if (item.latency > max) max = item.latency
      sum += item.latency
    }

    return {
      timestamps,
      latencies,
      count: valid.length,
      min: valid.length > 0 ? min : 0,
      max: valid.length > 0 ? max : 0,
      avg: valid.length > 0 ? sum / valid.length : 0,
    }
  })

  const hasChartData = $derived(seriesData.count > 0)

  function readTokenColor(varName: string, fallback: string): string {
    if (typeof document === 'undefined' || typeof getComputedStyle !== 'function') {
      return fallback
    }
    const raw = getComputedStyle(document.documentElement).getPropertyValue(varName).trim()
    return raw || fallback
  }

  function formatAxisLatency(v: number): string {
    if (!Number.isFinite(v)) return ''
    if (v > 0 && v < 10 && Math.abs(v - Math.round(v)) >= 0.05) {
      return `${v.toFixed(1)}ms`
    }
    return `${Math.round(v)}ms`
  }

  function formatHoverTime(tsSec: number, locale: string): string {
    return new Intl.DateTimeFormat(locale, {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(new Date(tsSec * 1000))
  }

  // Create uPlot instance only when DOM mount, theme, locale, height, or availability changes
  $effect(() => {
    const el = containerEl
    const activeTheme = themeController.resolvedTheme
    const activeLocale = i18n.locale
    const activeHeight = height
    const available = hasChartData

    if (!el || !available || !activeTheme) {
      plotInstance?.destroy()
      plotInstance = null
      hoverSample = null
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

      const strokeColor = readTokenColor('--chart-1', '#3b82f6')
      const textColor = readTokenColor('--muted-foreground', '#71717a')
      const gridColor = readTokenColor('--border', '#27272a')
      const initial = untrack(() => seriesData)
      const width = Math.max(240, el.clientWidth || 320)

      plotInstance?.destroy()
      el.innerHTML = ''

      const opts: uPlot.Options = {
        width,
        height: activeHeight,
        legend: { show: false },
        cursor: { drag: { x: false, y: false } },
        hooks: {
          setCursor: [
            (u) => {
              const idx = u.cursor.idx
              if (idx === null || idx === undefined || idx < 0) {
                hoverSample = null
                return
              }
              const ts = u.data[0]?.[idx]
              const lat = u.data[1]?.[idx]
              if (typeof ts === 'number' && typeof lat === 'number' && Number.isFinite(lat)) {
                hoverSample = { time: formatHoverTime(ts, activeLocale), latency: lat }
              } else {
                hoverSample = null
              }
            },
          ],
        },
        scales: {
          x: { time: true },
          y: {
            auto: true,
            range: (_u, _min, maxVal) => [0, Math.max(10, Math.ceil((maxVal || 10) * 1.15))],
          },
        },
        axes: [
          {
            stroke: textColor,
            grid: { stroke: gridColor, width: 1 },
            ticks: { stroke: gridColor, width: 1 },
            font: '11px "Geist Mono Variable", ui-monospace, monospace',
          },
          {
            stroke: textColor,
            grid: { stroke: gridColor, width: 1 },
            ticks: { stroke: gridColor, width: 1 },
            size: fitAxisToLabels,
            font: '11px "Geist Mono Variable", ui-monospace, monospace',
            values: (_u, vals) => vals.map((v) => formatAxisLatency(v)),
          },
        ],
        series: [
          {},
          {
            label: i18n.t('routes.cards.latency'),
            stroke: strokeColor,
            width: 2,
            fill: (u) => {
              const ctx = u.ctx
              const grad = ctx.createLinearGradient(0, 0, 0, activeHeight)
              grad.addColorStop(0, `color-mix(in oklch, ${strokeColor} 32%, transparent)`)
              grad.addColorStop(1, 'transparent')
              return grad
            },
            points: { show: (_u, _si, _i) => (plotInstance?.data[0]?.length ?? initial.count) <= 2 },
          },
        ],
      }

      const plot = new UPlot(opts, [initial.timestamps, initial.latencies], el)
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
      hoverSample = null
    }
  })

  // Update data in-place without recreating the chart
  $effect(() => {
    const data = seriesData
    if (plotInstance && data.count > 0) {
      plotInstance.setData([data.timestamps, data.latencies])
    }
  })
</script>

{#if seriesData.count === 0}
  <div
    class="flex h-36 items-center justify-center text-xs text-muted-foreground"
  >
    {i18n.t('routes.cards.noLatencyData')}
  </div>
{:else}
  <div class="space-y-2.5">
    <div class="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
      <div class="flex flex-wrap items-center gap-4">
        {#if uptimeRatio !== null}
          <div>
            <span class="text-muted-foreground">{i18n.t('routes.cards.uptimeRatio')}:</span>
            <span class="ml-1 font-mono font-semibold text-foreground">
              {formatPercent(uptimeRatio)}
            </span>
          </div>
        {/if}
        <div>
          <span class="text-muted-foreground">{i18n.t('routes.cards.avg')}:</span>
          <span class="ml-1 font-mono font-semibold text-foreground">
            {Math.round(seriesData.avg)}ms
          </span>
        </div>
        <div>
          <span class="text-muted-foreground">{i18n.t('routes.cards.min')}:</span>
          <span class="ml-1 font-mono font-semibold text-foreground">
            {Math.round(seriesData.min)}ms
          </span>
        </div>
        <div>
          <span class="text-muted-foreground">{i18n.t('routes.cards.max')}:</span>
          <span class="ml-1 font-mono font-semibold text-foreground">
            {Math.round(seriesData.max)}ms
          </span>
        </div>
      </div>
      {#if hoverSample}
        <div class="font-mono text-[11px] text-primary">
          {hoverSample.time} · {formatAxisLatency(hoverSample.latency)}
        </div>
      {/if}
    </div>
    <div bind:this={containerEl} class="w-full overflow-hidden"></div>
  </div>
{/if}
