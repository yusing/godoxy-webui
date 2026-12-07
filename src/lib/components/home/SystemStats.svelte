<script lang="ts">
  import type { StatsResponse, SystemInfo } from '@/lib/api'
  import { createPref } from '@/lib/persisted.svelte'
  import { wsManager } from '@/lib/ws-manager.svelte'
  import SystemStatsView from './SystemStatsView.svelte'

  let systemInfo = $state<SystemInfo | null>(null)
  let uptime = $state<number | null>(null)

  const secondDrivePref = createPref('home.selectedSecondDrive')

  $effect(() => {
    const subSys = wsManager.subscribe<SystemInfo>({
      endpoint: '/metrics/system_info',
      query: { interval: '2s' },
      onMessage: (data) => {
        systemInfo = data
      },
    })
    const subStats = wsManager.subscribe<StatsResponse>({
      endpoint: '/stats',
      onMessage: (data) => {
        uptime = data && typeof data.uptime === 'number' ? data.uptime : null
      },
    })

    return () => {
      subSys.unsubscribe()
      subStats.unsubscribe()
      secondDrivePref.destroy()
    }
  })
</script>

<SystemStatsView {systemInfo} {uptime} secondDrive={secondDrivePref.value} />
