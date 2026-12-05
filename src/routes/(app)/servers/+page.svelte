<script lang="ts">
  import { i18n } from '@/i18n/index.svelte'
  import { getServersContext } from '@/lib/components/servers/servers-store.svelte'

  const serversCtx = getServersContext()
</script>

<svelte:head>
  <title>{serversCtx.mainServerDisplayName} · {i18n.t('nav.servers')} · {i18n.t('app.title')}</title>
</svelte:head>

<div class="p-4 sm:p-6">
  <h1 class="text-lg font-semibold text-foreground">{serversCtx.mainServerDisplayName}</h1>
</div>
