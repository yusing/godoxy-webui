<script module lang="ts">
  import { defineMeta } from '@storybook/sveltekit'
  import { CheckCircle2, Info, ShieldAlert, TriangleAlert } from '@lucide/svelte'
  import Alert from './Alert.svelte'

  const { Story } = defineMeta({
    title: 'UI/Alert',
    component: Alert,
    tags: ['autodocs'],
    argTypes: {
      variant: {
        control: 'select',
        options: ['default', 'destructive', 'warning', 'success', 'info'],
      },
      title: { control: 'text' },
    },
  })
</script>

<Story name="Playground" args={{ variant: 'info', title: 'Configuration Synced' }}>
  {#snippet template(args)}
    <div class="max-w-xl">
      <Alert {...args}>
        {#snippet icon()}
          <Info class="h-4 w-4" />
        {/snippet}
        All 14 proxy routes were reloaded cleanly without dropping active connections.
      </Alert>
    </div>
  {/snippet}
</Story>

<Story name="All Variants" asChild>
  <div class="max-w-xl space-y-3">
    <Alert variant="default" title="Default Notice">
      Changes are persisted to <code class="font-mono text-xs">config.yml</code> on save.
    </Alert>
    <Alert variant="info" title="TLS Renewal Scheduled">
      {#snippet icon()}
        <Info class="h-4 w-4" />
      {/snippet}
      Wildcard certificate for <code class="font-mono text-xs">*.home.arpa</code> renews in 18 days.
    </Alert>
    <Alert variant="success" title="Agent Connected">
      {#snippet icon()}
        <CheckCircle2 class="h-4 w-4" />
      {/snippet}
      Remote Docker agent <code class="font-mono text-xs">nas-01</code> passed mTLS handshake.
    </Alert>
    <Alert variant="warning" title="Idlewatcher Timeout Low">
      {#snippet icon()}
        <TriangleAlert class="h-4 w-4" />
      {/snippet}
      Containers configured with a timeout under 30s may restart frequently during bursts.
    </Alert>
    <Alert variant="destructive" title="Validation Failed">
      {#snippet icon()}
        <ShieldAlert class="h-4 w-4" />
      {/snippet}
      Route <code class="font-mono text-xs">plex</code> points to unreachable upstream port 32400.
    </Alert>
  </div>
</Story>

<Story name="Title Only and Body Only" asChild>
  <div class="max-w-xl space-y-3">
    <Alert variant="success" title="Configuration saved" />
    <Alert variant="warning">
      Route <code class="font-mono text-xs">immich</code> has no healthcheck; it is assumed healthy.
    </Alert>
  </div>
</Story>

<Story name="Long Error Content" asChild>
  <div class="max-w-xl">
    <Alert variant="destructive" title="Failed to reload providers">
      {#snippet icon()}
        <ShieldAlert class="h-4 w-4" />
      {/snippet}
      <span class="break-all font-mono">
        docker provider "nas-01": Cannot connect to the Docker daemon at
        tcp://10.0.1.50:2375/v1.47/containers/json?all=1&filters=%7B%22label%22%3A%5B%22proxy.aliases%22%5D%7D.
        Is the docker daemon running?
      </span>
    </Alert>
  </div>
</Story>
