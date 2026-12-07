<script module lang="ts">
  import { defineMeta } from '@storybook/sveltekit'
  import { LoaderCircle, Plus, RefreshCw, Settings, Trash2 } from '@lucide/svelte'
  import Button from './Button.svelte'

  const { Story } = defineMeta({
    title: 'UI/Button',
    component: Button,
    tags: ['autodocs'],
    argTypes: {
      variant: {
        control: 'select',
        options: ['default', 'secondary', 'outline', 'ghost', 'destructive', 'link'],
      },
      size: {
        control: 'select',
        options: ['xs', 'sm', 'md', 'lg', 'icon', 'icon-sm'],
      },
      disabled: { control: 'boolean' },
    },
  })
</script>

<Story name="Playground" args={{ variant: 'default', size: 'md', disabled: false }}>
  {#snippet template(args)}
    <Button {...args}>Save Configuration</Button>
  {/snippet}
</Story>

<Story name="All Variants" asChild>
  <div class="flex flex-wrap items-center gap-3">
    <Button variant="default">Default</Button>
    <Button variant="secondary">Secondary</Button>
    <Button variant="outline">Outline</Button>
    <Button variant="ghost">Ghost</Button>
    <Button variant="destructive">Destructive</Button>
    <Button variant="link">Link Action</Button>
  </div>
</Story>

<Story name="Disabled Variants" asChild>
  <div class="flex flex-wrap items-center gap-3">
    <Button variant="default" disabled>Default</Button>
    <Button variant="secondary" disabled>Secondary</Button>
    <Button variant="outline" disabled>Outline</Button>
    <Button variant="ghost" disabled>Ghost</Button>
    <Button variant="destructive" disabled>Destructive</Button>
    <Button variant="link" disabled>Link Action</Button>
  </div>
</Story>

<Story name="Loading" asChild>
  <div class="flex flex-wrap items-center gap-3">
    <Button disabled>
      <LoaderCircle class="h-4 w-4 animate-spin" />
      Saving config.yml...
    </Button>
    <Button variant="outline" size="sm" disabled>
      <LoaderCircle class="h-3.5 w-3.5 animate-spin" />
      Validating
    </Button>
    <Button variant="ghost" size="icon-sm" disabled aria-label="Reloading">
      <LoaderCircle class="h-3.5 w-3.5 animate-spin" />
    </Button>
  </div>
</Story>

<Story name="Long Label Truncation" asChild>
  <div class="w-56 rounded-lg border bg-card p-3">
    <Button variant="outline" class="w-full justify-start">
      <Plus class="h-4 w-4" />
      <span class="truncate">Add route to homelab-services-production.yml</span>
    </Button>
  </div>
</Story>

<Story name="Sizes & Icons" asChild>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center gap-3">
      <Button size="xs">Extra Small</Button>
      <Button size="sm">Small</Button>
      <Button size="md">Medium</Button>
      <Button size="lg">Large</Button>
      <Button size="icon" variant="outline" aria-label="Settings">
        <Settings class="h-4 w-4" />
      </Button>
      <Button size="icon-sm" variant="ghost" aria-label="Refresh">
        <RefreshCw class="h-3.5 w-3.5" />
      </Button>
    </div>
    <div class="flex flex-wrap items-center gap-3">
      <Button>
        <Plus class="h-4 w-4" />
        Add Route
      </Button>
      <Button variant="destructive">
        <Trash2 class="h-4 w-4" />
        Delete
      </Button>
    </div>
  </div>
</Story>
