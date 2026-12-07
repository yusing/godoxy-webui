<script module lang="ts">
  import { defineMeta } from '@storybook/sveltekit'

  const { Story } = defineMeta({
    title: 'Foundation/Design Tokens',
    tags: ['autodocs'],
  })
</script>

<script lang="ts">
  const surfaceTokens = [
    { name: 'background', fg: 'foreground', cls: 'bg-background text-foreground border' },
    { name: 'card', fg: 'card-foreground', cls: 'bg-card text-card-foreground border' },
    { name: 'popover', fg: 'popover-foreground', cls: 'bg-popover text-popover-foreground border' },
    { name: 'muted', fg: 'muted-foreground', cls: 'bg-muted text-muted-foreground border' },
    { name: 'accent', fg: 'accent-foreground', cls: 'bg-accent text-accent-foreground border' },
  ]

  const brandTokens = [
    { name: 'primary', cls: 'bg-primary text-primary-foreground' },
    { name: 'secondary', cls: 'bg-secondary text-secondary-foreground' },
    { name: 'destructive', cls: 'bg-destructive text-destructive-foreground' },
  ]

  const semanticTokens = [
    { name: 'success', cls: 'bg-success text-white' },
    { name: 'warning', cls: 'bg-warning text-white' },
    { name: 'error', cls: 'bg-error text-white' },
    { name: 'info', cls: 'bg-info text-white' },
  ]

  const toneTokens = [
    { name: 'tone-running', cls: 'bg-tone-running' },
    { name: 'tone-stopped', cls: 'bg-tone-stopped' },
    { name: 'tone-napping', cls: 'bg-tone-napping' },
    { name: 'tone-starting', cls: 'bg-tone-starting' },
    { name: 'tone-cpu', cls: 'bg-tone-cpu' },
    { name: 'tone-mem', cls: 'bg-tone-mem' },
    { name: 'tone-net', cls: 'bg-tone-net' },
    { name: 'tone-block', cls: 'bg-tone-block' },
    { name: 'tone-pve', cls: 'bg-tone-pve' },
  ]

  const chartTokens = [
    { name: 'chart-1', cls: 'bg-chart-1' },
    { name: 'chart-2', cls: 'bg-chart-2' },
    { name: 'chart-3', cls: 'bg-chart-3' },
    { name: 'chart-4', cls: 'bg-chart-4' },
    { name: 'chart-5', cls: 'bg-chart-5' },
  ]
</script>

<Story name="Color Palette">
  <div class="space-y-8 max-w-4xl">
    <section class="space-y-3">
      <h3 class="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Surfaces</h3>
      <div class="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {#each surfaceTokens as token (token.name)}
          <div class="rounded-lg p-4 {token.cls}">
            <div class="text-sm font-medium">{token.name}</div>
            <div class="mt-1 font-mono text-xs opacity-75">--{token.name}</div>
          </div>
        {/each}
      </div>
    </section>

    <section class="space-y-3">
      <h3 class="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
        Brand &amp; Semantic
      </h3>
      <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {#each [...brandTokens, ...semanticTokens] as token (token.name)}
          <div class="rounded-lg p-4 {token.cls}">
            <div class="text-sm font-medium">{token.name}</div>
            <div class="mt-1 font-mono text-xs opacity-80">--{token.name}</div>
          </div>
        {/each}
      </div>
    </section>

    <section class="space-y-3">
      <h3 class="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
        Borders &amp; Focus
      </h3>
      <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div class="rounded-lg border border-border bg-card p-4">
          <div class="text-sm font-medium">border</div>
          <div class="mt-1 font-mono text-xs text-muted-foreground">--border</div>
        </div>
        <div class="rounded-lg border border-input bg-card p-4">
          <div class="text-sm font-medium">input</div>
          <div class="mt-1 font-mono text-xs text-muted-foreground">--input</div>
        </div>
        <div class="rounded-lg border border-border bg-card p-4 outline-2 outline-offset-2 outline-ring">
          <div class="text-sm font-medium">ring</div>
          <div class="mt-1 font-mono text-xs text-muted-foreground">--ring (focus outline)</div>
        </div>
      </div>
    </section>

    <section class="space-y-3">
      <h3 class="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
        Telemetry Tones
      </h3>
      <div class="grid grid-cols-3 gap-3 sm:grid-cols-5">
        {#each toneTokens as token (token.name)}
          <div class="flex items-center gap-2.5 rounded-lg border bg-card p-3">
            <span class="h-4 w-4 shrink-0 rounded-full {token.cls}"></span>
            <span class="font-mono text-xs">{token.name}</span>
          </div>
        {/each}
      </div>
    </section>

    <section class="space-y-3">
      <h3 class="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
        Chart Series &amp; Terminal
      </h3>
      <div class="flex flex-wrap gap-3">
        {#each chartTokens as token (token.name)}
          <div class="flex items-center gap-2 rounded-lg border bg-card px-3 py-2">
            <span class="h-3.5 w-3.5 rounded-sm {token.cls}"></span>
            <span class="font-mono text-xs">{token.name}</span>
          </div>
        {/each}
        <div
          class="flex items-center gap-2 rounded-lg border px-3 py-2 font-mono text-xs"
          style="background: var(--xterm-background); color: var(--xterm-foreground);"
        >
          $ godoxy status --verbose
        </div>
      </div>
    </section>
  </div>
</Story>

<Story name="Typography & Radii">
  <div class="space-y-6 max-w-3xl">
    <div class="space-y-2 rounded-lg border bg-card p-5">
      <p class="text-xs font-medium uppercase tracking-wider text-muted-foreground">
        Geist Sans (UI)
      </p>
      <h1 class="text-2xl font-semibold tracking-tight">GoDoxy Reverse Proxy Dashboard</h1>
      <p class="text-sm text-muted-foreground">
        Manage routes, TLS certificates, Docker containers, and Proxmox agents in real time.
      </p>
    </div>

    <div class="space-y-2 rounded-lg border bg-card p-5">
      <p class="text-xs font-medium uppercase tracking-wider text-muted-foreground">
        Geist Mono (Code &amp; Telemetry)
      </p>
      <p class="font-mono text-sm tabular-nums">
        p50: 1.42ms &middot; p95: 4.87ms &middot; p99: 12.04ms &middot; 99.98% uptime
      </p>
    </div>

    <div class="flex flex-wrap gap-4">
      <div
        class="flex h-16 w-24 items-center justify-center rounded-sm border bg-card font-mono text-xs"
      >
        radius-sm
      </div>
      <div
        class="flex h-16 w-24 items-center justify-center rounded-md border bg-card font-mono text-xs"
      >
        radius-md
      </div>
      <div
        class="flex h-16 w-24 items-center justify-center rounded-lg border bg-card font-mono text-xs"
      >
        radius-lg
      </div>
      <div
        class="flex h-16 w-24 items-center justify-center rounded-xl border bg-card font-mono text-xs"
      >
        radius-xl
      </div>
    </div>
  </div>
</Story>
