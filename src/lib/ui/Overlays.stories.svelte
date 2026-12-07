<script module lang="ts">
  import { defineMeta } from '@storybook/sveltekit'
  import { Command as CommandPrimitive } from 'bits-ui'
  import { Copy, MoreHorizontal, Pencil, Play, Square, Trash2 } from '@lucide/svelte'
  import type { ComponentProps } from 'svelte'
  import { expect, fireEvent, screen, waitFor, within } from 'storybook/test'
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

  type DialogArgs = ComponentProps<typeof Dialog>
  type SheetArgs = ComponentProps<typeof Sheet>
  type CommandArgs = ComponentProps<typeof CommandDialog>
  type PopoverArgs = Omit<ComponentProps<typeof Popover>, 'trigger'>
  type DropdownArgs = Omit<ComponentProps<typeof DropdownMenu>, 'trigger'>

  /** Open overlays cover the page, so docs render each story in its own frame. */
  const ownFrame = (height = 520) => ({ docs: { story: { inline: false, iframeHeight: height } } })

  const sideArg = { control: 'inline-radio', options: ['left', 'right', 'top', 'bottom'] } as const
  const alignArg = { control: 'inline-radio', options: ['start', 'center', 'end'] } as const

  const menuItemClass =
    'flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none data-highlighted:bg-accent data-disabled:pointer-events-none data-disabled:opacity-50'

  const commandItemClass =
    'flex cursor-pointer items-center justify-between rounded-md px-2 py-1.5 text-sm data-selected:bg-accent'

  const routeCommands = [
    { alias: 'grafana.home.arpa', port: ':3000' },
    { alias: 'immich.home.arpa', port: ':2283' },
    { alias: 'jellyfin.home.arpa', port: ':8096' },
    { alias: 'paperless.home.arpa', port: ':8000' },
  ]
</script>

<!-- Dialog: open by default so the canvas shows the dialog itself -->

{#snippet renameDialog(args: DialogArgs)}
  <div class="min-h-[420px]">
    <Dialog {...args}>
      {#snippet trigger({ props })}
        <Button {...props}>Rename Alias</Button>
      {/snippet}
      <div class="space-y-1.5">
        <label class="text-xs font-medium text-muted-foreground" for="dlg-alias">Alias</label>
        <Input id="dlg-alias" value="immich" />
        <p class="text-xs text-muted-foreground">
          Served at <span class="font-mono text-foreground">immich.home.arpa</span>
        </p>
      </div>
      {#snippet footer()}
        <Button variant="outline" size="sm">Cancel</Button>
        <Button size="sm">Save</Button>
      {/snippet}
    </Dialog>
  </div>
{/snippet}

<Story
  name="Dialog / Form"
  args={{
    open: true,
    title: 'Rename Route Alias',
    description: 'Update the public subdomain alias for this upstream service.',
    showClose: true,
  }}
  parameters={ownFrame()}
  template={renameDialog}
/>

<Story
  name="Dialog / Closed Trigger"
  args={{ open: false, title: 'Rename Route Alias' }}
  template={renameDialog}
/>

<Story name="Dialog / Destructive Confirm" parameters={ownFrame()} asChild>
  <div class="min-h-[360px]">
    <Dialog
      open={true}
      title="Delete route “plex”?"
      description="The route is removed from media.yml when you save the file."
      class="max-w-md"
    >
      <p class="text-sm">
        Upstream <span class="font-mono">http://10.0.1.30:32400</span> stops receiving traffic
        after the next reload.
      </p>
      {#snippet footer()}
        <Button variant="ghost" size="sm">Cancel</Button>
        <Button variant="destructive" size="sm">
          <Trash2 class="h-3.5 w-3.5" />
          Delete Route
        </Button>
      {/snippet}
    </Dialog>
  </div>
</Story>

<Story name="Dialog / Long Scrolling Body" parameters={ownFrame(640)} asChild>
  <div class="min-h-[600px]">
    <Dialog open={true} title="Access Log: grafana" showClose>
      <div class="space-y-1 font-mono text-xs">
        {#each Array.from({ length: 40 }, (_, i) => i) as i (i)}
          <div class="flex justify-between gap-3">
            <span class="text-muted-foreground">14:{String(i).padStart(2, '0')}:07</span>
            <span class="truncate">GET /api/dashboards/uid/{1000 + i}</span>
            <span class={i % 9 === 4 ? 'text-destructive' : 'text-success'}>
              {i % 9 === 4 ? 502 : 200}
            </span>
          </div>
        {/each}
      </div>
    </Dialog>
  </div>
</Story>

<!-- Sheet: each side -->

{#snippet routeSheet(args: SheetArgs)}
  <div class="min-h-[480px]">
    <Sheet {...args}>
      <div class="space-y-3 text-sm text-muted-foreground">
        <p>Upstream: <code class="font-mono text-foreground">http://10.0.1.22:2283</code></p>
        <p>Healthcheck: <code class="font-mono text-foreground">GET /api/server/ping (5s)</code></p>
        <p>Middlewares: <code class="font-mono text-foreground">cidr_whitelist, modify_response</code></p>
      </div>
      {#snippet footer()}
        <div class="flex justify-end gap-2">
          <Button variant="outline" size="sm">Open in Editor</Button>
          <Button size="sm">Restart</Button>
        </div>
      {/snippet}
    </Sheet>
  </div>
{/snippet}

<Story
  name="Sheet / Right"
  args={{
    open: true,
    side: 'right',
    title: 'Route Details',
    description: 'immich.home.arpa',
  }}
  argTypes={{ side: sideArg }}
  parameters={ownFrame()}
  template={routeSheet}
/>

<Story
  name="Sheet / Bottom"
  args={{
    open: true,
    side: 'bottom',
    title: 'Route Details',
    description: 'immich.home.arpa',
  }}
  argTypes={{ side: sideArg }}
  parameters={ownFrame()}
  template={routeSheet}
/>

<Story
  name="Sheet / Left Without Header"
  args={{ open: true, side: 'left', showClose: false }}
  argTypes={{ side: sideArg }}
  parameters={ownFrame()}
  template={routeSheet}
/>

<!-- CommandDialog -->

{#snippet commandPalette(args: CommandArgs)}
  <div class="min-h-[460px]">
    <CommandDialog {...args}>
      <CommandPrimitive.Group>
        <CommandPrimitive.GroupHeading class="px-2 py-1.5 text-xs font-medium text-muted-foreground">
          Routes
        </CommandPrimitive.GroupHeading>
        {#each routeCommands as cmd (cmd.alias)}
          <CommandPrimitive.Item class={commandItemClass} value={cmd.alias}>
            <span>{cmd.alias}</span>
            <span class="font-mono text-xs text-muted-foreground">{cmd.port}</span>
          </CommandPrimitive.Item>
        {/each}
      </CommandPrimitive.Group>
      <CommandPrimitive.Group>
        <CommandPrimitive.GroupHeading class="px-2 py-1.5 text-xs font-medium text-muted-foreground">
          Actions
        </CommandPrimitive.GroupHeading>
        <CommandPrimitive.Item class={commandItemClass} value="reload config">
          <span>Reload configuration</span>
        </CommandPrimitive.Item>
        <CommandPrimitive.Item class={commandItemClass} value="renew certificate">
          <span>Renew certificate</span>
        </CommandPrimitive.Item>
      </CommandPrimitive.Group>
    </CommandDialog>
  </div>
{/snippet}

<Story
  name="Command Dialog / All Results"
  args={{ open: true, value: '', placeholder: 'Jump to route or action...' }}
  parameters={ownFrame()}
  template={commandPalette}
/>

<Story
  name="Command Dialog / Filtered"
  args={{ open: true, value: 'home', placeholder: 'Jump to route or action...' }}
  parameters={ownFrame()}
  template={commandPalette}
/>

<Story
  name="Command Dialog / No Results"
  args={{
    open: true,
    value: 'kubernetes',
    placeholder: 'Jump to route or action...',
    emptyText: 'No routes or actions match “kubernetes”.',
  }}
  parameters={ownFrame()}
  template={commandPalette}
/>

<!-- Popover -->

{#snippet certPopover(args: PopoverArgs)}
  <div class="flex min-h-[260px] items-start justify-center pt-4">
    <Popover {...args}>
      {#snippet trigger({ props })}
        <Button variant="outline" {...props}>TLS Certificate</Button>
      {/snippet}
      <div class="space-y-1 text-xs">
        <div class="font-semibold text-foreground">*.example.com</div>
        <p class="text-muted-foreground">Issued by Let's Encrypt R11. Valid for 74 more days.</p>
      </div>
    </Popover>
  </div>
{/snippet}

<Story
  name="Popover / Open"
  args={{ open: true, side: 'bottom', align: 'center' }}
  argTypes={{ side: sideArg, align: alignArg }}
  template={certPopover}
/>

<!-- Tooltip -->

<Story
  name="Tooltip / Text"
  asChild
  play={async ({ canvasElement }) => {
    within(canvasElement).getByRole('button', { name: 'Restart' }).focus()
    await expect(await screen.findByText(/re-run health probe/)).toBeVisible()
  }}
>
  <div class="flex min-h-[160px] items-end justify-center">
    <Tooltip text="Restart container and re-run health probe">
      {#snippet children({ props })}
        <Button variant="secondary" {...props}>Restart</Button>
      {/snippet}
    </Tooltip>
  </div>
</Story>

<Story
  name="Tooltip / Rich Content"
  asChild
  play={async ({ canvasElement }) => {
    within(canvasElement).getByRole('button', { name: 'Latency' }).focus()
    await expect(await screen.findByText('p95 4.87ms')).toBeVisible()
  }}
>
  <div class="flex min-h-[200px] items-end justify-center">
    <Tooltip side="top">
      {#snippet content()}
        <div class="space-y-0.5 font-mono tabular-nums">
          <div>p50 1.42ms</div>
          <div>p95 4.87ms</div>
          <div>p99 12.04ms</div>
        </div>
      {/snippet}
      {#snippet children({ props })}
        <Button variant="outline" size="sm" {...props}>Latency</Button>
      {/snippet}
    </Tooltip>
  </div>
</Story>

<Story
  name="Tooltip / Long Text Wraps"
  asChild
  play={async ({ canvasElement }) => {
    within(canvasElement).getByRole('button', { name: 'Idle Policy' }).focus()
    await expect(await screen.findByText(/wakes it on the next request/)).toBeVisible()
  }}
>
  <div class="flex min-h-[200px] items-end justify-center">
    <Tooltip
      text="Idlewatcher stops this container after 15 minutes without traffic and wakes it on the next request to immich.home.arpa."
    >
      {#snippet children({ props })}
        <Button variant="outline" size="sm" {...props}>Idle Policy</Button>
      {/snippet}
    </Tooltip>
  </div>
</Story>

<Story
  name="Tooltip / Disabled"
  asChild
  play={async ({ canvasElement }) => {
    within(canvasElement).getByRole('button', { name: 'Delete' }).focus()
    await new Promise((resolve) => setTimeout(resolve, 300))
    await expect(screen.queryByText('Delete route')).toBeNull()
  }}
>
  <div class="flex min-h-[120px] items-end justify-center">
    <Tooltip text="Delete route" disabled>
      {#snippet children({ props })}
        <Button variant="destructive" size="sm" {...props}>Delete</Button>
      {/snippet}
    </Tooltip>
  </div>
</Story>

<!-- DropdownMenu -->

{#snippet routeActions(args: DropdownArgs)}
  <div class="flex min-h-[260px] justify-center pt-4">
    <DropdownMenu {...args}>
      {#snippet trigger({ props })}
        <Button variant="outline" size="sm" {...props}>
          Actions
          <MoreHorizontal class="h-4 w-4" />
        </Button>
      {/snippet}
      <DropdownMenuPrimitive.Item class={menuItemClass}>
        <Pencil class="h-3.5 w-3.5" />
        Edit Route
      </DropdownMenuPrimitive.Item>
      <DropdownMenuPrimitive.Item class={menuItemClass}>
        <Copy class="h-3.5 w-3.5" />
        Copy URL
      </DropdownMenuPrimitive.Item>
      <DropdownMenuPrimitive.Item class={menuItemClass} disabled>
        <Play class="h-3.5 w-3.5" />
        Start (already running)
      </DropdownMenuPrimitive.Item>
      <DropdownMenuPrimitive.Separator class="my-1 h-px bg-border" />
      <DropdownMenuPrimitive.Item
        class="{menuItemClass} text-destructive data-highlighted:bg-destructive/10"
      >
        <Trash2 class="h-3.5 w-3.5" />
        Remove
      </DropdownMenuPrimitive.Item>
    </DropdownMenu>
  </div>
{/snippet}

<Story
  name="Dropdown Menu / Open"
  args={{ open: true, side: 'bottom', align: 'end' }}
  argTypes={{ side: sideArg, align: alignArg }}
  template={routeActions}
/>

<!-- ContextMenu: opened at a pointer position inside the target -->

<Story
  name="Context Menu / Open"
  asChild
  play={async ({ canvasElement }) => {
    const target = within(canvasElement).getByText('Right-click a container')
    const rect = target.getBoundingClientRect()
    await fireEvent.contextMenu(target, { clientX: rect.left + 24, clientY: rect.top + 20 })
    await waitFor(() => expect(screen.getByRole('menu')).toBeVisible())
  }}
>
  <div class="min-h-[240px]">
    <ContextMenu>
      {#snippet trigger({ props })}
        <div
          {...props}
          class="flex h-20 w-64 select-none items-center justify-center rounded-lg border border-dashed bg-muted/40 text-xs text-muted-foreground"
        >
          Right-click a container
        </div>
      {/snippet}
      <ContextMenuPrimitive.Item class={menuItemClass}>
        <Play class="h-3.5 w-3.5" />
        Start Container
      </ContextMenuPrimitive.Item>
      <ContextMenuPrimitive.Item class={menuItemClass}>
        <Square class="h-3.5 w-3.5" />
        Stop Container
      </ContextMenuPrimitive.Item>
    </ContextMenu>
  </div>
</Story>

