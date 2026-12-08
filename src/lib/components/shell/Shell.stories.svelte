<script module lang="ts">
  import { defineMeta, type ArgTypes } from '@storybook/sveltekit'
  import { toast } from '@/lib/ui'
  import CommandPaletteView from './CommandPaletteView.svelte'
  import DirtyGuardModal from './DirtyGuardModal.svelte'
  import GoDoxyErrorAlert from './GoDoxyErrorAlert.svelte'
  import TitlebarView from './TitlebarView.svelte'

  const { Story } = defineMeta({
    title: 'Shell/Navigation & Feedback',
    tags: ['autodocs'],
  })

  // Overlay stories render in their own iframe on the docs page so open
  // dialogs do not stack on top of each other.
  const isolatedDocs = { docs: { story: { inline: false, iframeHeight: 560 } } }

  const titlebarArgTypes: ArgTypes = {
    wsStatus: { control: 'inline-radio', options: ['idle', 'connected', 'reconnecting', 'offline'] },
    version: { control: 'text' },
  }

  const paletteApps = [
    { alias: 'adguard', name: 'AdGuard Home', url: 'https://adguard.home.arpa' },
    { alias: 'grafana', name: 'Grafana', url: 'https://grafana.home.arpa' },
    { alias: 'home-assistant', name: 'Home Assistant', url: 'https://home-assistant.home.arpa' },
    { alias: 'immich', name: 'Immich', url: 'https://immich.home.arpa' },
    { alias: 'jellyfin', name: 'Jellyfin', url: 'https://jellyfin.home.arpa' },
    { alias: 'nextcloud', name: 'Nextcloud', url: 'https://nextcloud.home.arpa' },
  ]
  const paletteRoutes = ['adguard', 'forgejo', 'grafana', 'home-assistant', 'immich', 'jellyfin', 'nextcloud']
  const paletteAgents = ['nas-01', 'pve-node-2']
  const paletteFiles = [
    { type: 'config' as const, filename: 'config.yml' },
    { type: 'provider' as const, filename: 'docker.yml' },
    { type: 'provider' as const, filename: 'routes.yml' },
    { type: 'middleware' as const, filename: 'auth.yml' },
  ]

  const reloadError = {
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

  const subjectChainError = {
    subjects: ['routes', 'grafana', 'healthcheck'],
    err: 'interval: time: invalid duration "5"',
  }

  const ansiError =
    '\u001b[31mERR\u001b[0m docker: \u001b[1mcannot connect to Docker daemon\u001b[0m at unix:///var/run/docker.sock'
</script>

<!-- Titlebar: WebSocket connection pill states -->

<Story
  name="Titlebar / Connected"
  parameters={{ layout: 'fullscreen' }}
  args={{ wsStatus: 'connected', version: 'v0.27.4' }}
  argTypes={titlebarArgTypes}
>
  {#snippet template(args)}
    <TitlebarView
      wsStatus={args.wsStatus}
      version={args.version}
      onOpenCommandPalette={() => toast('Open command palette')}
      onReconnect={() => toast('Reconnect all sockets')}
    />
  {/snippet}
</Story>

<Story
  name="Titlebar / Reconnecting"
  parameters={{ layout: 'fullscreen' }}
  args={{ wsStatus: 'reconnecting', version: 'v0.27.4' }}
  argTypes={titlebarArgTypes}
>
  {#snippet template(args)}
    <TitlebarView
      wsStatus={args.wsStatus}
      version={args.version}
      onOpenCommandPalette={() => toast('Open command palette')}
      onReconnect={() => toast('Reconnect all sockets')}
    />
  {/snippet}
</Story>

<Story
  name="Titlebar / Offline"
  parameters={{ layout: 'fullscreen' }}
  args={{ wsStatus: 'offline', version: '' }}
  argTypes={titlebarArgTypes}
>
  {#snippet template(args)}
    <TitlebarView
      wsStatus={args.wsStatus}
      version={args.version}
      onOpenCommandPalette={() => toast('Open command palette')}
      onReconnect={() => toast('Reconnect all sockets')}
    />
  {/snippet}
</Story>

<Story
  name="Titlebar / Idle"
  parameters={{ layout: 'fullscreen' }}
  args={{ wsStatus: 'idle', version: 'v0.27.4' }}
  argTypes={titlebarArgTypes}
>
  {#snippet template(args)}
    <TitlebarView
      wsStatus={args.wsStatus}
      version={args.version}
      onOpenCommandPalette={() => toast('Open command palette')}
      onReconnect={() => toast('Reconnect all sockets')}
    />
  {/snippet}
</Story>

<Story
  name="Titlebar / Mobile Menu Open"
  parameters={{ layout: 'fullscreen', ...isolatedDocs }}
  args={{ wsStatus: 'connected', version: 'v0.27.4', mobileMenuOpen: true }}
  argTypes={titlebarArgTypes}
>
  {#snippet template(args)}
    <TitlebarView
      wsStatus={args.wsStatus}
      version={args.version}
      mobileMenuOpen={args.mobileMenuOpen}
      onOpenCommandPalette={() => toast('Open command palette')}
      onReconnect={() => toast('Reconnect all sockets')}
    />
  {/snippet}
</Story>

<!-- CommandPalette -->

<Story
  name="Command Palette / Loaded Entries"
  parameters={isolatedDocs}
  args={{
    open: true,
    query: '',
    homepageApps: paletteApps,
    routeAliases: paletteRoutes,
    agentNames: paletteAgents,
    configFiles: paletteFiles,
    version: 'v0.27.4',
  }}
>
  {#snippet template(args)}
    <CommandPaletteView
      open={args.open}
      query={args.query}
      homepageApps={args.homepageApps}
      routeAliases={args.routeAliases}
      agentNames={args.agentNames}
      configFiles={args.configFiles}
      version={args.version}
      onLaunchApp={(app) => toast(`Launch ${app.name}`)}
      onReconnect={() => toast('Reconnect all sockets')}
    />
  {/snippet}
</Story>

<Story
  name="Command Palette / Filtered"
  parameters={isolatedDocs}
  args={{
    open: true,
    query: 'graf',
    homepageApps: paletteApps,
    routeAliases: paletteRoutes,
    agentNames: paletteAgents,
    configFiles: paletteFiles,
    version: 'v0.27.4',
  }}
>
  {#snippet template(args)}
    <CommandPaletteView
      open={args.open}
      query={args.query}
      homepageApps={args.homepageApps}
      routeAliases={args.routeAliases}
      agentNames={args.agentNames}
      configFiles={args.configFiles}
      version={args.version}
      onLaunchApp={(app) => toast(`Launch ${app.name}`)}
      onReconnect={() => toast('Reconnect all sockets')}
    />
  {/snippet}
</Story>

<Story
  name="Command Palette / No Results"
  parameters={isolatedDocs}
  args={{
    open: true,
    query: 'paperless',
    homepageApps: paletteApps,
    routeAliases: paletteRoutes,
    agentNames: paletteAgents,
    configFiles: paletteFiles,
    version: 'v0.27.4',
  }}
>
  {#snippet template(args)}
    <CommandPaletteView
      open={args.open}
      query={args.query}
      homepageApps={args.homepageApps}
      routeAliases={args.routeAliases}
      agentNames={args.agentNames}
      configFiles={args.configFiles}
      version={args.version}
      onLaunchApp={(app) => toast(`Launch ${app.name}`)}
      onReconnect={() => toast('Reconnect all sockets')}
    />
  {/snippet}
</Story>

<Story
  name="Command Palette / Static Entries Only"
  parameters={isolatedDocs}
  args={{ open: true, query: '', homepageApps: [], routeAliases: [], agentNames: [], configFiles: [] }}
>
  {#snippet template(args)}
    <CommandPaletteView
      open={args.open}
      query={args.query}
      homepageApps={args.homepageApps}
      routeAliases={args.routeAliases}
      agentNames={args.agentNames}
      configFiles={args.configFiles}
      onReconnect={() => toast('Reconnect all sockets')}
    />
  {/snippet}
</Story>

<!-- DirtyGuardModal -->

<Story
  name="Dirty Guard / Save Or Discard"
  parameters={isolatedDocs}
  args={{ open: true, isDirty: true }}
>
  {#snippet template(args)}
    <DirtyGuardModal
      open={args.open}
      isDirty={args.isDirty}
      onSave={async () => {
        toast.success('Saved config.yml')
        return true
      }}
      onDiscard={() => toast('Discarded changes')}
    />
  {/snippet}
</Story>

<Story
  name="Dirty Guard / Discard Only"
  parameters={isolatedDocs}
  args={{ open: true, isDirty: true }}
>
  {#snippet template(args)}
    <DirtyGuardModal
      open={args.open}
      isDirty={args.isDirty}
      onDiscard={() => toast('Discarded changes')}
    />
  {/snippet}
</Story>

<!-- GoDoxyErrorAlert -->

<Story
  name="Error Alert / Plain Message"
  args={{ title: 'Docker unreachable', error: 'dial tcp 10.0.1.25:2375: connect: connection refused' }}
>
  {#snippet template(args)}
    <div class="max-w-2xl">
      <GoDoxyErrorAlert title={args.title} error={args.error} />
    </div>
  {/snippet}
</Story>

<Story
  name="Error Alert / Nested Config Errors"
  args={{ title: 'Reload failed', error: reloadError }}
>
  {#snippet template(args)}
    <div class="max-w-2xl">
      <GoDoxyErrorAlert title={args.title} error={args.error} />
    </div>
  {/snippet}
</Story>

<Story
  name="Error Alert / Subject Chain"
  args={{ title: 'Invalid route', error: subjectChainError }}
>
  {#snippet template(args)}
    <div class="max-w-2xl">
      <GoDoxyErrorAlert title={args.title} error={args.error} />
    </div>
  {/snippet}
</Story>

<Story
  name="Error Alert / ANSI Colored Log"
  args={{ title: 'Provider error', error: ansiError }}
>
  {#snippet template(args)}
    <div class="max-w-2xl">
      <GoDoxyErrorAlert title={args.title} error={args.error} />
    </div>
  {/snippet}
</Story>
