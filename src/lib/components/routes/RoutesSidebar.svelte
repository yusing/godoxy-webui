<script lang="ts">
  import { goto } from '$app/navigation'
  import { page } from '$app/state'
  import { createPref } from '@/lib/persisted.svelte'
  import { getRoutesContext } from './routes-store.svelte'
  import RoutesSidebarView from './RoutesSidebarView.svelte'

  const routesCtx = getRoutesContext()
  const displaySettingsPref = createPref('routes.displaySettings')

  const selectedAlias = $derived(page.params.alias ? decodeURIComponent(page.params.alias) : '')

  $effect(() => {
    return () => {
      displaySettingsPref.destroy()
    }
  })
</script>

<RoutesSidebarView
  routes={routesCtx.routes}
  uptimeByAlias={routesCtx.uptimeByAlias}
  loaded={routesCtx.loaded}
  {selectedAlias}
  settings={displaySettingsPref.value}
  uptimePeriod={routesCtx.uptimePeriod}
  onUptimePeriodChange={(period) => routesCtx.setUptimePeriod(period)}
  onSettingsChange={(next) => {
    displaySettingsPref.value = next
  }}
  onSelect={(alias) => {
    // eslint-disable-next-line svelte/no-navigation-without-resolve
    void goto(`/routes/${encodeURIComponent(alias)}`)
  }}
/>
