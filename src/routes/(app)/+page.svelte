<script lang="ts">
  import { i18n } from '@/i18n/index.svelte'
  import AppsGrid from '@/lib/components/home/AppsGrid.svelte'
  import EventsList from '@/lib/components/home/EventsList.svelte'
  import SystemStats from '@/lib/components/home/SystemStats.svelte'
</script>

<svelte:head>
  <title>{i18n.t('nav.apps')} · {i18n.t('app.title')}</title>
</svelte:head>

<div class="flex min-h-0 flex-1 flex-col gap-3 p-3 sm:p-4 lg:h-[calc(100dvh-3rem)] lg:flex-none lg:overflow-hidden">
  <SystemStats />

  <div class="grid min-h-0 flex-1 grid-cols-1 gap-3 lg:grid-cols-12">
    <div class="flex min-h-0 flex-col lg:col-span-8">
      <AppsGrid />
    </div>
    <div class="lg:col-span-4 lg:min-h-0">
      <EventsList />
    </div>
  </div>
</div>

