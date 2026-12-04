import { useMemo } from 'react'
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import { useI18n } from '@/components/i18n'
import { store, useSelectedRoute } from '@/components/routes/store'
import { type ChartConfig, ChartContainer } from '@/components/ui/chart'
import type { MetricsPeriod } from '@/lib/api'
import { getOwnValue } from '@/lib/utils'

function formatChartTimestamp(d: number, period: MetricsPeriod) {
  if (period === '1h') {
    return new Date(d).toLocaleString('en-US', {
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    })
  }
  if (period === '1d') {
    return new Date(d).toLocaleString('en-US', {
      day: 'numeric',
      hour: 'numeric',
    })
  }
  if (period === '1mo') {
    return new Date(d).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
    })
  }
  // 5m, 15m
  return new Date(d).toLocaleString('en-US', {
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  })
}

function RouteResponseTimeChart() {
  const { t } = useI18n()
  const chartConfig: ChartConfig = useMemo(
    () => ({
      latency: {
        label: t('i18n_routes.latency'),
        color: 'var(--chart-1)',
      },
    }),
    [t]
  )
  const selected = useSelectedRoute()
  const statuses =
    store.useCompute('uptime', data => getOwnValue(data, selected)?.statuses, [selected]) ?? []

  if (!selected) {
    return null
  }

  return (
    <ChartContainer className="max-h-60 w-full" config={chartConfig}>
      <AreaChart accessibilityLayer data={statuses ?? []}>
        <CartesianGrid vertical={false} />
        <XAxis
          dataKey="timestamp"
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          tickFormatter={d => formatChartTimestamp(d, '1h')}
        />
        <YAxis
          domain={[0, (dataMax: number) => dataMax * 1.5]}
          tickLine={false}
          axisLine={false}
          tickFormatter={lat => `${lat} ms`}
        />
        <Area
          dataKey="latency"
          type="monotone"
          fill="var(--color-latency)"
          fillOpacity={0.2}
          stroke="var(--color-latency)"
          isAnimationActive={false}
        />
      </AreaChart>
    </ChartContainer>
  )
}

export default RouteResponseTimeChart
