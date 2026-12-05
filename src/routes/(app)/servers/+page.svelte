<script lang="ts">
  import { i18n } from '@/i18n/index.svelte'
  import ServerTelemetryWorkspace from '@/lib/components/servers/ServerTelemetryWorkspace.svelte'
  import { getServersContext } from '@/lib/components/servers/servers-store.svelte'

  const serversCtx = getServersContext()
</script>

<svelte:head>
  <title>{serversCtx.mainServerDisplayName} · {i18n.t('nav.servers')} · {i18n.t('app.title')}</title>
</svelte:head>

<ServerTelemetryWorkspace agent={null} />
