<script module lang="ts">
  import { defineMeta } from '@storybook/sveltekit'
  import { ShieldCheck, Sparkles, TriangleAlert } from '@lucide/svelte'
  import Badge from './Badge.svelte'

  const { Story } = defineMeta({
    title: 'UI/Badge',
    component: Badge,
    tags: ['autodocs'],
    argTypes: {
      variant: {
        control: 'select',
        options: [
          'default',
          'secondary',
          'outline',
          'destructive',
          'success',
          'warning',
          'info',
          'muted',
        ],
      },
    },
  })
</script>

<Story name="Playground" args={{ variant: 'success' }}>
  {#snippet template(args)}
    <div class="flex items-center gap-3 text-sm">
      <span class="font-medium">grafana.home.arpa</span>
      <Badge {...args}>Healthy &middot; 2.1ms</Badge>
    </div>
  {/snippet}
</Story>

<Story name="All Variants" asChild>
  <div class="flex flex-wrap items-center gap-2">
    <Badge variant="default">Default</Badge>
    <Badge variant="secondary">Secondary</Badge>
    <Badge variant="outline">Outline</Badge>
    <Badge variant="success">
      <ShieldCheck class="h-3 w-3" />
      Healthy
    </Badge>
    <Badge variant="warning">
      <TriangleAlert class="h-3 w-3" />
      Napping
    </Badge>
    <Badge variant="destructive">Unhealthy</Badge>
    <Badge variant="info">
      <Sparkles class="h-3 w-3" />
      Autocert
    </Badge>
    <Badge variant="muted">Paused</Badge>
  </div>
</Story>

<Story name="In Context" asChild>
  <div class="max-w-md divide-y divide-border rounded-lg border bg-card text-sm">
    {#each [
      { alias: 'grafana', host: '10.0.1.14:3000', variant: 'success', label: 'Healthy' },
      { alias: 'immich', host: '10.0.1.22:2283', variant: 'warning', label: 'Napping' },
      { alias: 'plex', host: '10.0.1.30:32400', variant: 'destructive', label: 'Unhealthy' },
      { alias: 'jellyfin', host: '10.0.1.31:8096', variant: 'info', label: 'Starting' },
      { alias: 'paperless', host: '10.0.1.45:8000', variant: 'muted', label: 'Paused' },
    ] as const as row (row.alias)}
      <div class="flex items-center justify-between gap-3 px-3 py-2">
        <div class="min-w-0">
          <div class="font-medium">{row.alias}</div>
          <div class="font-mono text-xs text-muted-foreground">{row.host}</div>
        </div>
        <Badge variant={row.variant}>{row.label}</Badge>
      </div>
    {/each}
  </div>
</Story>

<Story name="Long Text Truncation" asChild>
  <div class="w-56 rounded-lg border bg-card p-3">
    <Badge variant="info" class="max-w-full overflow-hidden">
      <span class="truncate">
        Autocert renewing *.media.internal.example.com and 3 more
      </span>
    </Badge>
  </div>
</Story>
