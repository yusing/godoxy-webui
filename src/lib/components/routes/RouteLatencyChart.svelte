<script lang="ts">
  import type uPlot from 'uplot'
  import { i18n } from '@/i18n/index.svelte'
  import type { RouteStatus } from '@/lib/api'
  import { themeController } from '@/lib/theme.svelte'

  interface Props {
    statuses?: RouteStatus[]
    height?: number
  }

  let { statuses = [], height = 190 }: Props = $props()

  let containerEl = $state<HTMLDivElement | null>(null)
  let plotInstance: uPlot | null = null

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

  function readTokenColor(varName: string, fallback: string): string {
    if (typeof document === 'undefined' || typeof getComputedStyle !== 'function') {
      return fallback
    }
    const raw = getComputedStyle(document.documentElement).getPropertyValue(varName).trim()
    return raw || fallback
  }

  $effect(() => {
    const el = containerEl
    const data = seriesData
    const activeTheme = themeController.resolvedTheme
    if (!el || data.count === 0 || !activeTheme) {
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

      const strokeColor = readTokenColor('--chart-1', '#3b82f6')
      const textColor = readTokenColor('--muted-foreground', '#71717a')
      const gridColor = readTokenColor('--border', '#27272a')

      const width = Math.max(240, el.clientWidth || 320)

      plotInstance?.destroy()
      el.innerHTML = ''

      const opts: uPlot.Options = {
        width,
        height,
        legend: { show: false },
        cursor: { drag: { x: false, y: false } },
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
            size: 52,
            font: '11px "Geist Mono Variable", ui-monospace, monospace',
            values: (_u, vals) => vals.map((v) => `${Math.round(v)}ms`),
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
              const grad = ctx.createLinearGradient(0, 0, 0, height)
              grad.addColorStop(0, `color-mix(in oklch, ${strokeColor} 32%, transparent)`)
              grad.addColorStop(1, 'transparent')
              return grad
            },
            points: { show: data.count <= 2 },
          },
        ],
      }

      const plot = new UPlot(opts, [data.timestamps, data.latencies], el)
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
</script>

{#if seriesData.count === 0}
  <div
    class="flex h-36 items-center justify-center rounded-md border border-dashed border-border text-xs text-muted-foreground"
  >
    {i18n.t('routes.cards.noLatencyData')}
  </div>
{:else}
  <div class="space-y-2.5">
    <div class="flex flex-wrap items-center gap-4 text-xs tabular-nums">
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
    <div bind:this={containerEl} class="w-full overflow-hidden"></div>
  </div>
{/if}

