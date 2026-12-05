<script lang="ts">
  import { FileCode2, LayoutGrid, Play, Route, Server, Settings } from '@lucide/svelte'
  import { i18n } from '@/i18n/index.svelte'
  import { Badge, Card } from '@/lib/ui'

  const sections = $derived([
    { href: '/routes', label: i18n.t('nav.routes'), icon: Route },
    { href: '/servers', label: i18n.t('nav.servers'), icon: Server },
    { href: '/config', label: i18n.t('nav.config'), icon: FileCode2 },
    { href: '/playground', label: i18n.t('nav.playground'), icon: Play },
    { href: '/settings', label: i18n.t('nav.settings'), icon: Settings },
  ])
</script>

<svelte:head>
  <title>{i18n.t('app.title')}</title>
</svelte:head>

<div class="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 p-4 sm:p-6">
  <div class="flex flex-wrap items-center justify-between gap-3">
    <div class="flex items-center gap-2.5">
      <LayoutGrid class="h-5 w-5 text-primary" />
      <h1 class="text-lg font-semibold tracking-tight">{i18n.t('nav.apps')}</h1>
    </div>
    <Badge variant="muted" class="font-mono text-[11px]">⌘K</Badge>
  </div>

  <Card title={i18n.t('app.title')} description={i18n.t('dashboard.placeholderDescription')}>
    <!-- eslint-disable svelte/no-navigation-without-resolve -->
    <div class="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
      {#each sections as section (section.href)}
        {@const Icon = section.icon}
        <a
          href={section.href}
          class="flex items-center gap-3 rounded-md border border-border bg-background/60 px-3.5 py-2.5 text-sm font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-accent/50"
        >
          <Icon class="h-4 w-4 text-muted-foreground" />
          <span>{section.label}</span>
        </a>
      {/each}
    </div>
    <!-- eslint-enable svelte/no-navigation-without-resolve -->
  </Card>
</div>

