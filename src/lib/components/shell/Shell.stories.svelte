<script module lang="ts">
  import { defineMeta } from '@storybook/sveltekit'
  import { Button } from '@/lib/ui'
  import CommandPalette from './CommandPalette.svelte'
  import DirtyGuardModal from './DirtyGuardModal.svelte'
  import GoDoxyErrorAlert from './GoDoxyErrorAlert.svelte'
  import Titlebar from './Titlebar.svelte'

  const { Story } = defineMeta({
    title: 'Shell/Navigation & Feedback',
    tags: ['autodocs'],
  })
</script>

<script lang="ts">
  let paletteOpen = $state(false)
  let dirtyGuardRef = $state<{
    requestAction: (action: () => void | Promise<void>) => void
  } | null>(null)
  let guardStatus = $state('Idle')

  const nestedError = {
    err: 'failed to reload configuration',
    extras: [
      {
        subject: 'providers/docker.yml',
        err: 'invalid route definition',
        extras: [
          { subject: 'plex', err: 'port 99999 out of range (1-65535)' },
          { subject: 'jellyfin', err: 'unknown middleware "rate_limit_v2"' },
        ],
      },
      {
        subject: 'autocert',
        err: 'missing CLOUDFLARE_DNS_API_TOKEN credential',
      },
    ],
  }
</script>

<Story name="GoDoxyErrorAlert">
  <div class="max-w-2xl space-y-4">
    <GoDoxyErrorAlert
      title="Simple Error"
      error="dial tcp 10.0.1.25:2375: connect: connection refused"
    />
    <GoDoxyErrorAlert title="Nested Configuration Errors" error={nestedError} />
  </div>
</Story>

<Story name="DirtyGuardModal">
  <div class="space-y-3">
    <Button
      variant="outline"
      onclick={() =>
        dirtyGuardRef?.requestAction(() => {
          guardStatus = 'Navigated after confirmation!'
        })}
    >
      Trigger Unsaved Changes Guard
    </Button>
    <p class="text-xs text-muted-foreground">
      Status: <span class="font-mono">{guardStatus}</span>
    </p>
    <DirtyGuardModal
      bind:this={dirtyGuardRef}
      isDirty={true}
      onSave={async () => {
        guardStatus = 'Saved!'
        return true
      }}
      onDiscard={() => {
        guardStatus = 'Discarded!'
      }}
    />
  </div>
</Story>

<Story name="Titlebar" parameters={{ layout: 'fullscreen' }}>
  <div class="min-h-[160px] bg-background">
    <Titlebar onOpenCommandPalette={() => (paletteOpen = true)} />
    <div class="p-6 text-xs text-muted-foreground">
      Click the search button in the titlebar to open the Command Palette.
    </div>
    <CommandPalette bind:open={paletteOpen} />
  </div>
</Story>

<Story name="CommandPalette">
  <div class="space-y-3">
    <Button variant="outline" onclick={() => (paletteOpen = true)}>Open Command Palette</Button>
    <p class="text-xs text-muted-foreground">
      Supports fuzzy navigation across pages, loaded routes, servers, and actions.
    </p>
    <CommandPalette bind:open={paletteOpen} />
  </div>
</Story>
