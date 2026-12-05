<script lang="ts">
  import { Route } from '@lucide/svelte'
  import { i18n } from '@/i18n/index.svelte'
</script>

<svelte:head>
  <title>{i18n.t('nav.routes')} · {i18n.t('app.title')}</title>
</svelte:head>

<div class="flex h-full min-h-64 flex-col items-center justify-center gap-2 p-6 text-center text-muted-foreground">
  <Route class="h-8 w-8 opacity-40" />
  <p class="text-sm font-medium text-foreground">{i18n.t('routes.selectPromptTitle')}</p>
  <p class="max-w-sm text-xs">{i18n.t('routes.selectPromptDescription')}</p>
</div>

