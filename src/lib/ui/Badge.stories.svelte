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

<Story name="Default" args={{ variant: 'default' }}>
  {#snippet template(args)}
    <Badge {...args}>HTTP/3</Badge>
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
