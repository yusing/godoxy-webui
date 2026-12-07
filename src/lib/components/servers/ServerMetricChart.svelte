<script lang="ts">
  import type { SystemInfoAggregateMode } from '@/lib/api'
  import type { MetricsPeriod, TemperatureUnit } from '@/lib/persisted.svelte'
  import { unwrapSystemInfoAggregate } from '@/lib/stats-utils'
  import { wsManager } from '@/lib/ws-manager.svelte'
  import { mergeAggregateEntries, type ChartUnit } from './server-chart-utils'
  import ServerMetricChartView from './ServerMetricChartView.svelte'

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
          if (primaryLoaded) return
          // A clean close before any message means the server has no series for
          // this metric (e.g. no GPU); show it as empty instead of loading forever.
          if (event.wasClean) primaryLoaded = true
          else primaryFailed = true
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
            if (secondaryLoaded) return
            if (event.wasClean) secondaryLoaded = true
            else secondaryFailed = true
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
</script>

<ServerMetricChartView
  entries={rawEntries}
  {loaded}
  failed={wsFailed}
  {period}
  {title}
  {unit}
  {temperatureUnit}
  {hideWhenEmpty}
  {height}
  class={className}
/>
