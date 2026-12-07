<script module lang="ts">
  import { defineMeta } from '@storybook/sveltekit'
  import Badge from './Badge.svelte'
  import Button from './Button.svelte'
  import Card from './Card.svelte'

  const { Story } = defineMeta({
    title: 'UI/Card',
    component: Card,
    tags: ['autodocs'],
  })
</script>

<Story name="Basic" asChild>
  <div class="max-w-md">
    <Card
      title="Autocert Provider"
      description="Automatic Let's Encrypt wildcard certificates via DNS-01."
    >
      <div class="space-y-2 text-sm text-muted-foreground">
        <div class="flex justify-between">
          <span>Provider</span>
          <span class="font-mono text-foreground">cloudflare</span>
        </div>
        <div class="flex justify-between">
          <span>Domains</span>
          <span class="font-mono text-foreground">*.example.com</span>
        </div>
      </div>
      {#snippet footer()}
        <div class="flex justify-end gap-2">
          <Button variant="outline" size="sm">Inspect</Button>
          <Button size="sm">Renew Now</Button>
        </div>
      {/snippet}
    </Card>
  </div>
</Story>

<Story name="Custom Header" asChild>
  <div class="max-w-md">
    <Card>
      {#snippet header()}
        <div class="flex items-center justify-between gap-2">
          <div>
            <h3 class="text-sm font-semibold">grafana.home.arpa</h3>
            <p class="text-xs text-muted-foreground">http://10.0.1.14:3000</p>
          </div>
          <Badge variant="success">Healthy</Badge>
        </div>
      {/snippet}
      <p class="text-sm text-muted-foreground">
        Average latency <span class="font-mono text-foreground">2.1ms</span> over the last 24h.
      </p>
    </Card>
  </div>
</Story>
