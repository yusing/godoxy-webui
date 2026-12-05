<script module lang="ts">
  import { defineMeta } from '@storybook/sveltekit'
  import { Command as CommandPrimitive } from 'bits-ui'
  import { Copy, MoreHorizontal, Pencil, Play, Square, Trash2 } from '@lucide/svelte'
  import Button from './Button.svelte'
  import CommandDialog from './CommandDialog.svelte'
  import ContextMenu from './ContextMenu.svelte'
  import Dialog from './Dialog.svelte'
  import DropdownMenu from './DropdownMenu.svelte'
  import { ContextMenuPrimitive, DropdownMenuPrimitive } from './index'
  import Input from './Input.svelte'
  import Popover from './Popover.svelte'
  import Sheet from './Sheet.svelte'
  import Tooltip from './Tooltip.svelte'

  const { Story } = defineMeta({
    title: 'UI/Overlays & Menus',
    tags: ['autodocs'],
  })
</script>

<script lang="ts">
  let dialogOpen = $state(false)
  let sheetOpen = $state(false)
  let commandOpen = $state(false)
</script>

<Story name="Dialog & Sheet">
  <div class="flex flex-wrap gap-3">
    <Dialog
      bind:open={dialogOpen}
      title="Rename Route Alias"
      description="Update the public subdomain alias for this upstream service."
    >
      {#snippet trigger({ props })}
        <Button {...props}>Open Dialog</Button>
      {/snippet}
      <div class="space-y-2 py-2">
        <label class="text-xs font-medium text-muted-foreground" for="dlg-alias">Alias</label>
        <Input id="dlg-alias" value="immich" />
      </div>
      {#snippet footer()}
        <Button variant="outline" onclick={() => (dialogOpen = false)}>Cancel</Button>
        <Button onclick={() => (dialogOpen = false)}>Save</Button>
      {/snippet}
    </Dialog>

    <Sheet
      bind:open={sheetOpen}
      side="right"
      title="Route Details"
      description="Inspect middleware chain and health probes."
    >
      {#snippet trigger({ props })}
        <Button variant="outline" {...props}>Open Right Sheet</Button>
      {/snippet}
      <div class="space-y-3 text-sm text-muted-foreground">
        <p>Upstream: <code class="font-mono text-foreground">http://10.0.1.22:2283</code></p>
        <p>Healthcheck: <code class="font-mono text-foreground">GET /api/server/ping (5s)</code></p>
      </div>
    </Sheet>

    <Button variant="secondary" onclick={() => (commandOpen = true)}>Open Command Dialog</Button>
    <CommandDialog bind:open={commandOpen} placeholder="Jump to route or action...">
      <CommandPrimitive.Group>
        <CommandPrimitive.GroupHeading
          class="px-2 py-1.5 text-xs font-medium text-muted-foreground"
        >
          Routes
        </CommandPrimitive.GroupHeading>
        <CommandPrimitive.Item
          class="flex cursor-pointer items-center justify-between rounded-md px-2 py-1.5 text-sm data-selected:bg-accent"
          onSelect={() => (commandOpen = false)}
        >
          <span>grafana.home.arpa</span>
          <span class="font-mono text-xs text-muted-foreground">:3000</span>
        </CommandPrimitive.Item>
        <CommandPrimitive.Item
          class="flex cursor-pointer items-center justify-between rounded-md px-2 py-1.5 text-sm data-selected:bg-accent"
          onSelect={() => (commandOpen = false)}
        >
          <span>immich.home.arpa</span>
          <span class="font-mono text-xs text-muted-foreground">:2283</span>
        </CommandPrimitive.Item>
      </CommandPrimitive.Group>
    </CommandDialog>
  </div>
</Story>

<Story name="Popover, Tooltip & Menus">
  <div class="flex flex-wrap items-center gap-4">
    <Popover>
      {#snippet trigger({ props })}
        <Button variant="outline" {...props}>Popover Info</Button>
      {/snippet}
      <div class="w-56 space-y-1 text-xs">
        <div class="font-semibold text-foreground">TLS Certificate</div>
        <p class="text-muted-foreground">Issued by Let's Encrypt R10. Valid for 74 more days.</p>
      </div>
    </Popover>

    <Tooltip text="Restart container and re-run health probe">
      {#snippet children({ props })}
        <Button variant="secondary" {...props}>Hover for Tooltip</Button>
      {/snippet}
    </Tooltip>

    <DropdownMenu>
      {#snippet trigger({ props })}
        <Button variant="outline" size="sm" {...props}>
          Actions
          <MoreHorizontal class="h-4 w-4" />
        </Button>
      {/snippet}
      <DropdownMenuPrimitive.Item
        class="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm data-highlighted:bg-accent"
      >
        <Pencil class="h-3.5 w-3.5" />
        Edit Route
      </DropdownMenuPrimitive.Item>
      <DropdownMenuPrimitive.Item
        class="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm data-highlighted:bg-accent"
      >
        <Copy class="h-3.5 w-3.5" />
        Copy URL
      </DropdownMenuPrimitive.Item>
      <DropdownMenuPrimitive.Separator class="my-1 h-px bg-border" />
      <DropdownMenuPrimitive.Item
        class="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm text-destructive data-highlighted:bg-destructive/10"
      >
        <Trash2 class="h-3.5 w-3.5" />
        Remove
      </DropdownMenuPrimitive.Item>
    </DropdownMenu>

    <ContextMenu>
      {#snippet trigger({ props })}
        <div
          {...props}
          class="flex h-16 w-48 select-none items-center justify-center rounded-lg border border-dashed bg-muted/40 text-xs text-muted-foreground"
        >
          Right-click here
        </div>
      {/snippet}
      <ContextMenuPrimitive.Item
        class="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm data-highlighted:bg-accent"
      >
        <Play class="h-3.5 w-3.5" />
        Start Container
      </ContextMenuPrimitive.Item>
      <ContextMenuPrimitive.Item
        class="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm data-highlighted:bg-accent"
      >
        <Square class="h-3.5 w-3.5" />
        Stop Container
      </ContextMenuPrimitive.Item>
    </ContextMenu>
  </div>
</Story>
