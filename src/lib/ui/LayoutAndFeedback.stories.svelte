<script module lang="ts">
  import { defineMeta } from '@storybook/sveltekit'
  import { Pane, PaneResizer } from 'paneforge'
  import Accordion from './Accordion.svelte'
  import Button from './Button.svelte'
  import { TabsPrimitive, toast } from './index'
  import Resizable from './Resizable.svelte'
  import ScrollArea from './ScrollArea.svelte'
  import Skeleton from './Skeleton.svelte'
  import Tabs from './Tabs.svelte'

  const { Story } = defineMeta({
    title: 'UI/Layout & Feedback',
    tags: ['autodocs'],
  })
</script>

<script lang="ts">
  let activeTab = $state('overview')
  let accordionValues = $state<string[]>(['healthcheck'])
</script>

<Story name="Tabs">
  <div class="max-w-lg">
    <Tabs
      bind:value={activeTab}
      items={[
        { value: 'overview', label: 'Overview' },
        { value: 'metrics', label: 'Metrics' },
        { value: 'logs', label: 'Logs' },
        { value: 'disabled', label: 'Locked', disabled: true },
      ]}
    >
      <TabsPrimitive.Content value="overview" class="mt-3 rounded-lg border bg-card p-4 text-sm">
        Upstream <code class="font-mono">http://10.0.1.12:8080</code> with HTTP/3 enabled.
      </TabsPrimitive.Content>
      <TabsPrimitive.Content value="metrics" class="mt-3 rounded-lg border bg-card p-4 text-sm">
        Requests/min: 412 &middot; Error rate: 0.02%.
      </TabsPrimitive.Content>
      <TabsPrimitive.Content
        value="logs"
        class="mt-3 rounded-lg border bg-card p-4 font-mono text-xs"
      >
        [INFO] healthcheck ok (200 OK in 1.8ms)
      </TabsPrimitive.Content>
    </Tabs>
  </div>
</Story>

<Story name="Accordion">
  <div class="max-w-lg">
    <Accordion
      type="multiple"
      bind:value={accordionValues}
      items={[
        { value: 'healthcheck', title: 'Healthcheck Probe' },
        { value: 'idlewatcher', title: 'Idlewatcher Policy' },
        { value: 'loadbalance', title: 'Load Balancing' },
      ]}
    >
      {#snippet itemContent(item)}
        {#if item.value === 'healthcheck'}
          Polls <code class="font-mono text-xs">GET /healthz</code> every 5 seconds with a 3s timeout.
        {:else if item.value === 'idlewatcher'}
          Stops container after 15m of zero traffic and wakes on the next incoming request.
        {:else}
          Uses least-connections across 3 healthy backend replicas.
        {/if}
      {/snippet}
    </Accordion>
  </div>
</Story>

<Story name="ScrollArea & Resizable">
  <div class="grid max-w-3xl gap-6 md:grid-cols-2">
    <ScrollArea class="h-44 rounded-lg border bg-card p-3">
      <div class="space-y-2 text-xs">
        {#each Array.from({ length: 16 }, (_, i) => i + 1) as idx (idx)}
          <div
            class="flex items-center justify-between rounded bg-muted/50 px-2.5 py-1.5 font-mono"
          >
            <span>route-{String(idx).padStart(2, '0')}.home.arpa</span>
            <span class="text-success">200 OK</span>
          </div>
        {/each}
      </div>
    </ScrollArea>

    <div class="h-44 overflow-hidden rounded-lg border bg-card">
      <Resizable direction="horizontal" class="h-full">
        <Pane defaultSize={40} minSize={20}>
          <div class="flex h-full items-center justify-center p-3 text-xs text-muted-foreground">
            Sidebar Pane
          </div>
        </Pane>
        <PaneResizer class="w-1.5 bg-border transition-colors hover:bg-primary/40" />
        <Pane defaultSize={60} minSize={30}>
          <div class="flex h-full items-center justify-center p-3 text-xs text-muted-foreground">
            Editor Pane (drag divider)
          </div>
        </Pane>
      </Resizable>
    </div>
  </div>
</Story>

<Story name="Skeleton & Toaster">
  <div class="max-w-lg space-y-6">
    <div class="flex items-center gap-3 rounded-lg border bg-card p-4">
      <Skeleton class="h-10 w-10 rounded-lg" />
      <div class="flex-1 space-y-2">
        <Skeleton class="h-4 w-1/2" />
        <Skeleton class="h-3 w-3/4" />
      </div>
    </div>

    <div class="flex flex-wrap gap-2">
      <Button size="sm" variant="outline" onclick={() => toast('Configuration reloaded')}>
        Default Toast
      </Button>
      <Button size="sm" variant="outline" onclick={() => toast.success('Certificate renewed')}>
        Success Toast
      </Button>
      <Button
        size="sm"
        variant="outline"
        onclick={() => toast.warning('High memory usage on nas-01')}
      >
        Warning Toast
      </Button>
      <Button
        size="sm"
        variant="outline"
        onclick={() => toast.error('Failed to reach Docker socket')}
      >
        Error Toast
      </Button>
    </div>
  </div>
</Story>
