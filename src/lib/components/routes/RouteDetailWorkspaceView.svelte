<script lang="ts">
  import type { Snippet } from 'svelte'
  import { ExternalLink, Moon } from '@lucide/svelte'
  import { stringify as stringifyYaml } from 'yaml'
  import { i18n } from '@/i18n/index.svelte'
  import type { RouteUptimeAggregate, RouteWithPublicURLs } from '@/lib/api'
  import AppIcon from '@/lib/components/common/AppIcon.svelte'
  import HealthBadge from '@/lib/components/common/HealthBadge.svelte'
  import GoDoxyErrorAlert from '@/lib/components/shell/GoDoxyErrorAlert.svelte'
  import {
    formatGoDuration,
    formatPercent,
    formatRelTime,
    formatRoundedGoDuration,
    providerName,
  } from '@/lib/format'
  import { themeController } from '@/lib/theme.svelte'
  import { Badge, Card, Skeleton } from '@/lib/ui'
  import { cn } from '@/lib/utils'
  import RouteLatencyChart from './RouteLatencyChart.svelte'
  import { UPTIME_PERIODS, type RoutesUptimePeriod } from './routes-utils'

  interface Props {
    route: RouteWithPublicURLs
    /** Uptime and latency history for this route over `uptimePeriod`. */
    uptime?: RouteUptimeAggregate | null
    /** Shows a chart skeleton until the first uptime sample arrives. */
    uptimeLoading?: boolean
    /** Period of the response time card; independent of the sidebar uptime bars. */
    uptimePeriod?: RoutesUptimePeriod
    onPeriodChange?: (period: RoutesUptimePeriod) => void
    /** Start/stop/restart buttons beside the title. */
    controls?: Snippet
    /** Live resource usage strip under the header. */
    stats?: Snippet
    /** Live log terminal; shown only for Docker and Proxmox routes. */
    logs?: Snippet
  }

  let {
    route,
    uptime = null,
    uptimeLoading = false,
    uptimePeriod = '1h',
    onPeriodChange,
    controls,
    stats,
    logs,
  }: Props = $props()

  let highlightedRulesHtml = $state<string | null>(null)

  const displayName = $derived(route.homepage?.name?.trim() || route.alias)
  const isStream = $derived(route.scheme === 'tcp' || route.scheme === 'udp')
  const isHttpLike = $derived(!isStream && route.scheme !== 'fileserver')
  const showHomepageCard = $derived(!isStream && !route.excluded)
  const showPortsCard = $derived(isStream || Boolean(route.port?.listening))

  const rulesSourceText = $derived.by(() => {
    if (!route.rules || route.rules.length === 0) return ''
    return route.rules
      .map((rule) => {
        const lines: string[] = []
        if (rule.name) lines.push(`# ${rule.name}`)
        const condition = rule.on?.trim() || 'default'
        const body = (rule.do || '')
          .trim()
          .split('\n')
          .map((line) => `  ${line}`)
          .join('\n')
        lines.push(`${condition} {\n${body}\n}`)
        return lines.join('\n')
      })
      .join('\n\n')
  })

  // Lazy highlight rules block using shiki/core only when route has rules
  $effect(() => {
    const source = rulesSourceText
    const theme = themeController.resolvedTheme === 'dark' ? 'github-dark' : 'github-light'
    if (!source) {
      highlightedRulesHtml = null
      return
    }
    let cancelled = false
    void (async () => {
      try {
        const { createRulesShikiHighlighter } = await import('@/lib/codemirror/rules-block-shiki')
        const highlighter = await createRulesShikiHighlighter()
        if (cancelled) return
        highlightedRulesHtml = highlighter.codeToHtml(source, {
          lang: 'godoxy-rules',
          theme,
        })
      } catch {
        if (!cancelled) highlightedRulesHtml = null
      }
    })()
    return () => {
      cancelled = true
    }
  })

  const middlewaresYaml = $derived.by(() => {
    if (!route.middlewares || Object.keys(route.middlewares).length === 0) return ''
    try {
      return stringifyYaml(route.middlewares).trim()
    } catch {
      return JSON.stringify(route.middlewares, null, 2)
    }
  })

  const accessLogYaml = $derived.by(() => {
    if (!route.access_log) return ''
    try {
      return stringifyYaml(route.access_log).trim()
    } catch {
      return JSON.stringify(route.access_log, null, 2)
    }
  })

  const lbConfig = $derived(route.load_balance ?? route.health?.extra?.config ?? null)
  const lbOptionsYaml = $derived.by(() => {
    if (!lbConfig?.options || Object.keys(lbConfig.options).length === 0) return ''
    try {
      return stringifyYaml(lbConfig.options).trim()
    } catch {
      return JSON.stringify(lbConfig.options, null, 2)
    }
  })

  const poolEntries = $derived.by(() => {
    const pool = route.health?.extra?.pool
    if (!pool || typeof pool !== 'object') return []
    return Object.entries(pool).map(([key, val]) => {
      const rec = val && typeof val === 'object' ? (val as Record<string, unknown>) : {}
      const display = typeof rec.name === 'string' && rec.name.trim() ? rec.name.trim() : key
      const extra =
        rec.extra && typeof rec.extra === 'object' ? (rec.extra as Record<string, unknown>) : null
      const priority =
        typeof rec.priority === 'number'
          ? rec.priority
          : typeof extra?.priority === 'number'
            ? extra.priority
            : null
      const isLocal =
        typeof rec.is_local === 'boolean'
          ? rec.is_local
          : typeof rec.local === 'boolean'
            ? rec.local
            : typeof extra?.is_local === 'boolean'
              ? extra.is_local
              : typeof extra?.local === 'boolean'
                ? extra.local
                : false
      return {
        key,
        name: display,
        status: typeof rec.status === 'string' ? rec.status : 'unknown',
        latency: typeof rec.latency === 'number' ? rec.latency : null,
        uptime: typeof rec.uptime === 'number' ? rec.uptime : null,
        detail: typeof rec.detail === 'string' ? rec.detail : '',
        url: typeof rec.url === 'string' ? rec.url : '',
        priority,
        isLocal,
      }
    })
  })

  const liveSleepIn = $derived.by(() => {
    const h = route.health as unknown as { sleep_in?: unknown; status?: string } | null | undefined
    if (!h || h.status !== 'healthy') return 0
    return typeof h.sleep_in === 'number' && h.sleep_in > 0 ? h.sleep_in : 0
  })

  const containerLabels = $derived(
    route.container?.labels ? Object.entries(route.container.labels) : []
  )
  const containerMounts = $derived(
    route.container?.mounts ? Object.entries(route.container.mounts) : []
  )
  const containerPublicPorts = $derived(
    route.container?.public_ports ? Object.entries(route.container.public_ports) : []
  )
  const containerPrivatePorts = $derived(
    route.container?.private_ports ? Object.entries(route.container.private_ports) : []
  )

  function boolBadge(val: boolean | null | undefined) {
    return val ? i18n.t('routes.cards.yes') : i18n.t('routes.cards.no')
  }

  function formatImage(img?: RouteWithPublicURLs['container'] extends infer C
    ? C extends { image: infer I }
      ? I
      : never
    : never): string {
    if (!img) return ''
    const base = [img.author, img.name].filter(Boolean).join('/')
    return img.tag ? `${base}:${img.tag}` : base
  }
</script>

<div class="flex flex-col gap-4 p-4 sm:p-5">
  <!-- Header -->
  <div class="flex flex-wrap items-start justify-between gap-3">
    <div class="flex min-w-0 items-center gap-3">
      <AppIcon
        alias={route.alias}
        url={route.homepage?.icon || undefined}
        name={displayName}
        size={36}
      />
      <div class="min-w-0">
        <div class="flex flex-wrap items-center gap-2">
          <h1 class="truncate text-lg font-semibold tracking-tight text-foreground">
            {displayName}
          </h1>
          <HealthBadge status={route.health?.status ?? uptime?.current_status} />
          {#if route.excluded}
            <Badge variant="warning">{i18n.t('routes.cards.excluded')}</Badge>
          {/if}
        </div>
        {#if displayName !== route.alias}
          <p class="truncate font-mono text-xs text-muted-foreground">{route.alias}</p>
        {/if}
      </div>
    </div>

    {@render controls?.()}
  </div>

  <!-- Live Stats Bar -->
  {@render stats?.()}

  <!-- Live Terminal Logs -->
  {#if logs && (route.container || route.proxmox)}
    {@render logs()}
  {/if}

  <!-- 13 Detail Cards Grid -->
  <div class="grid grid-cols-1 gap-4 xl:grid-cols-2">
    <!-- 1. Basic Info -->
    <Card title={i18n.t('routes.cards.basicInfo')}>
      <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-xs">
        <dt class="text-muted-foreground">{i18n.t('routes.cards.alias')}</dt>
        <dd class="truncate font-mono text-foreground">{route.alias}</dd>

        <dt class="text-muted-foreground">{i18n.t('routes.cards.scheme')}</dt>
        <dd><Badge variant="outline" class="font-mono uppercase">{route.scheme}</Badge></dd>

        {#if route.host}
          <dt class="text-muted-foreground">{i18n.t('routes.cards.host')}</dt>
          <dd class="break-all font-mono text-foreground">{route.host}</dd>
        {/if}

        {#if route.purl}
          <dt class="text-muted-foreground">{i18n.t('routes.cards.proxyUrl')}</dt>
          <dd class="break-all font-mono text-foreground">{route.purl}</dd>
        {/if}

        {#if route.lurl}
          <dt class="text-muted-foreground">{i18n.t('routes.cards.listeningUrl')}</dt>
          <dd class="break-all font-mono text-foreground">{route.lurl}</dd>
        {/if}

        {#if route.public_urls && route.public_urls.length > 0}
          <dt class="text-muted-foreground">{i18n.t('routes.cards.publicUrls')}</dt>
          <dd class="flex flex-col gap-1">
            {#each route.public_urls as url (url)}
              <!-- eslint-disable svelte/no-navigation-without-resolve -->
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex items-center gap-1 break-all font-mono text-primary hover:underline"
              >
                <span>{url}</span>
                <ExternalLink class="h-3 w-3 shrink-0" />
              </a>
              <!-- eslint-enable svelte/no-navigation-without-resolve -->
            {/each}
          </dd>
        {/if}

        {#if route.agent}
          <dt class="text-muted-foreground">{i18n.t('routes.cards.agent')}</dt>
          <dd class="font-mono text-foreground">{route.agent}</dd>
        {/if}

        {#if route.provider}
          <dt class="text-muted-foreground">{i18n.t('routes.cards.provider')}</dt>
          <dd class="font-mono text-foreground">{providerName(route.provider)}</dd>
        {/if}

        {#if route.scheme === 'fileserver' && route.root}
          <dt class="text-muted-foreground">{i18n.t('routes.cards.root')}</dt>
          <dd class="break-all font-mono text-foreground">{route.root}</dd>
        {/if}

        {#if route.excluded && route.excluded_reason}
          <dt class="text-muted-foreground">{i18n.t('routes.cards.excludedReason')}</dt>
          <dd class="text-warning">{route.excluded_reason}</dd>
        {/if}
      </dl>
    </Card>

    <!-- 2. Response Time Area Chart -->
    <Card>
      {#snippet header()}
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h3 class="text-sm font-semibold leading-none tracking-tight">
            {i18n.t('routes.cards.responseTime')}
          </h3>
          {#if onPeriodChange}
            <div
              role="group"
              aria-label={i18n.t('routes.cards.responseTimePeriod')}
              class="inline-flex items-center rounded-md border border-border bg-muted/60 p-0.5"
            >
              {#each UPTIME_PERIODS as p (p)}
                <button
                  type="button"
                  aria-pressed={uptimePeriod === p}
                  onclick={() => onPeriodChange(p)}
                  class={cn(
                    'rounded-sm px-1.5 py-0.5 font-mono text-[11px] transition-colors cursor-pointer',
                    uptimePeriod === p
                      ? 'bg-card font-medium text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {p}
                </button>
              {/each}
            </div>
          {/if}
        </div>
      {/snippet}
      {#if uptimeLoading && !uptime}
        <div class="space-y-2.5">
          <Skeleton class="h-4 w-48" />
          <Skeleton class="h-[190px] w-full" />
        </div>
      {:else}
        <RouteLatencyChart statuses={uptime?.statuses ?? []} uptimeRatio={uptime?.uptime ?? null} />
      {/if}
    </Card>

    <!-- 3. Ports -->
    {#if showPortsCard}
      <Card title={i18n.t('routes.cards.ports')}>
        <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-xs tabular-nums">
          <dt class="text-muted-foreground">{i18n.t('routes.cards.listeningPort')}</dt>
          <dd class="font-mono text-foreground">{route.port?.listening || '—'}</dd>

          <dt class="text-muted-foreground">{i18n.t('routes.cards.proxyPort')}</dt>
          <dd class="font-mono text-foreground">{route.port?.proxy || '—'}</dd>

          {#if route.bind}
            <dt class="text-muted-foreground">{i18n.t('routes.cards.bind')}</dt>
            <dd class="font-mono text-foreground">{route.bind}</dd>
          {/if}

          {#if route.scheme === 'tcp'}
            <dt class="text-muted-foreground">{i18n.t('routes.cards.tlsTermination')}</dt>
            <dd>{boolBadge(route.tls_termination)}</dd>

            <dt class="text-muted-foreground">{i18n.t('routes.cards.relayProxyProtocol')}</dt>
            <dd>{boolBadge(route.relay_proxy_protocol_header)}</dd>
          {/if}
        </dl>
      </Card>
    {/if}

    <!-- 4. Status -->
    <Card title={i18n.t('routes.cards.status')}>
      <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-xs tabular-nums">
        <dt class="text-muted-foreground">{i18n.t('routes.cards.health')}</dt>
        <dd><HealthBadge status={route.health?.status ?? uptime?.current_status} /></dd>

        <dt class="text-muted-foreground">{i18n.t('routes.cards.latency')}</dt>
        <dd class="font-mono text-foreground">
          {route.health?.latency ? `${Math.round(route.health.latency)}ms` : '—'}
        </dd>

        <dt class="text-muted-foreground">{i18n.t('routes.cards.uptime')}</dt>
        <dd class="font-mono text-foreground">
          {#if route.health?.uptime}
            {formatGoDuration(route.health.uptime * 1e9)}
          {:else if uptime}
            {formatPercent(uptime.uptime)}
          {:else}
            —
          {/if}
        </dd>

        <dt class="text-muted-foreground">{i18n.t('routes.cards.lastCheck')}</dt>
        <dd class="text-foreground">
          {route.health?.lastSeen ? formatRelTime(route.health.lastSeen, Date.now(), i18n.locale) : '—'}
        </dd>

        {#if route.health?.detail}
          <dt class="text-muted-foreground">{i18n.t('routes.cards.detail')}</dt>
          <dd class="break-words font-mono text-foreground">{route.health.detail}</dd>
        {/if}

        {#if liveSleepIn > 0}
          <dt class="text-muted-foreground">{i18n.t('home.sleepCountdown')}</dt>
          <dd class="inline-flex items-center gap-1 font-mono text-tone-napping">
            <Moon class="h-3 w-3" />
            <span>{formatRoundedGoDuration(liveSleepIn)}</span>
          </dd>
        {/if}
      </dl>
    </Card>

    <!-- 5. Configuration -->
    <Card title={i18n.t('routes.cards.configuration')}>
      <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-xs tabular-nums">
        {#if isHttpLike}
          <dt class="text-muted-foreground">{i18n.t('routes.cards.compression')}</dt>
          <dd>
            {route.disable_compression ? i18n.t('routes.cards.disabled') : i18n.t('routes.cards.enabled')}
          </dd>

          <dt class="text-muted-foreground">{i18n.t('routes.cards.tlsVerify')}</dt>
          <dd>
            {route.no_tls_verify ? i18n.t('routes.cards.skipped') : i18n.t('routes.cards.enabled')}
          </dd>

          {#if route.max_conns_per_host > 0}
            <dt class="text-muted-foreground">{i18n.t('routes.cards.maxConns')}</dt>
            <dd class="font-mono">{route.max_conns_per_host}</dd>
          {/if}

          {#if route.response_header_timeout > 0}
            <dt class="text-muted-foreground">{i18n.t('routes.cards.responseHeaderTimeout')}</dt>
            <dd class="font-mono">{formatGoDuration(route.response_header_timeout)}</dd>
          {/if}

          {#if route.inbound_mtls_profile}
            <dt class="text-muted-foreground">{i18n.t('routes.cards.inboundMtls')}</dt>
            <dd class="font-mono">{route.inbound_mtls_profile}</dd>
          {/if}
        {/if}

        {#if route.scheme === 'https'}
          {#if route.ssl_server_name}
            <dt class="text-muted-foreground">{i18n.t('routes.cards.sslServerName')}</dt>
            <dd class="font-mono">{route.ssl_server_name}</dd>
          {/if}

          {#if route.ssl_protocols && route.ssl_protocols.length > 0}
            <dt class="text-muted-foreground">{i18n.t('routes.cards.sslProtocols')}</dt>
            <dd class="flex flex-wrap gap-1">
              {#each route.ssl_protocols as proto (proto)}
                <Badge variant="muted" class="font-mono text-[10px]">{proto}</Badge>
              {/each}
            </dd>
          {/if}
        {/if}

        {#if route.rule_file}
          <dt class="text-muted-foreground">{i18n.t('routes.cards.ruleFile')}</dt>
          <dd class="font-mono">{route.rule_file}</dd>
        {/if}

        {#if route.scheme === 'fileserver' && route.spa}
          <dt class="text-muted-foreground">SPA</dt>
          <dd>{boolBadge(route.spa)}{route.index ? ` (${route.index})` : ''}</dd>
        {/if}
      </dl>
    </Card>

    <!-- 6. Health Check -->
    {#if route.healthcheck}
      <Card title={i18n.t('routes.cards.healthCheck')}>
        <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-xs tabular-nums">
          <dt class="text-muted-foreground">{i18n.t('routes.cards.healthCheck')}</dt>
          <dd>
            {route.healthcheck.disable ? i18n.t('routes.cards.disabled') : i18n.t('routes.cards.enabled')}
          </dd>

          {#if route.healthcheck.path}
            <dt class="text-muted-foreground">{i18n.t('routes.cards.path')}</dt>
            <dd class="font-mono">{route.healthcheck.path}</dd>
          {/if}

          <dt class="text-muted-foreground">{i18n.t('routes.cards.interval')}</dt>
          <dd class="font-mono">{formatGoDuration(route.healthcheck.interval)}</dd>

          <dt class="text-muted-foreground">{i18n.t('routes.cards.timeout')}</dt>
          <dd class="font-mono">{formatGoDuration(route.healthcheck.timeout)}</dd>

          <dt class="text-muted-foreground">{i18n.t('routes.cards.retries')}</dt>
          <dd class="font-mono">{route.healthcheck.retries}</dd>

          <dt class="text-muted-foreground">{i18n.t('routes.cards.method')}</dt>
          <dd class="font-mono">{route.healthcheck.use_get ? 'GET' : 'HEAD'}</dd>

          <dt class="text-muted-foreground">{i18n.t('routes.cards.silenceWindows')}</dt>
          <dd>
            {#if route.healthcheck.silence === null || route.healthcheck.silence === undefined}
              <span class="text-muted-foreground">{i18n.t('routes.cards.inheritDefault')}</span>
            {:else if route.healthcheck.silence.length === 0}
              <span class="text-muted-foreground">{i18n.t('routes.cards.disabled')}</span>
            {:else}
              <div class="flex flex-wrap gap-1">
                {#each route.healthcheck.silence as win (win)}
                  <Badge variant="muted" class="font-mono text-[10px]">{win}</Badge>
                {/each}
              </div>
            {/if}
          </dd>
        </dl>
      </Card>
    {/if}

    <!-- 7. Homepage Configuration (hidden for TCP/UDP & excluded routes) -->
    {#if showHomepageCard && route.homepage}
      <Card title={i18n.t('routes.cards.homepage')}>
        <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-xs">
          <dt class="text-muted-foreground">{i18n.t('routes.cards.visible')}</dt>
          <dd>{boolBadge(route.homepage.show)}</dd>

          <dt class="text-muted-foreground">{i18n.t('home.categories.favorites')}</dt>
          <dd>{boolBadge(route.homepage.favorite)}</dd>

          {#if route.homepage.name}
            <dt class="text-muted-foreground">{i18n.t('home.edit.name')}</dt>
            <dd>{route.homepage.name}</dd>
          {/if}

          {#if route.homepage.category}
            <dt class="text-muted-foreground">{i18n.t('home.edit.category')}</dt>
            <dd><Badge variant="muted">{route.homepage.category}</Badge></dd>
          {/if}

          {#if route.homepage.description}
            <dt class="text-muted-foreground">{i18n.t('home.edit.description')}</dt>
            <dd class="text-muted-foreground">{route.homepage.description}</dd>
          {/if}

          {#if route.homepage.url}
            <dt class="text-muted-foreground">URL</dt>
            <dd class="break-all font-mono">{route.homepage.url}</dd>
          {/if}

          {#if route.homepage.icon}
            <dt class="text-muted-foreground">{i18n.t('home.edit.icon')}</dt>
            <dd class="break-all font-mono">{route.homepage.icon}</dd>
          {/if}
        </dl>
      </Card>
    {/if}

    <!-- 8. Rules (read-only highlighted) -->
    {#if route.rules && route.rules.length > 0}
      <Card title={i18n.t('routes.cards.rules')} class="xl:col-span-2">
        {#if highlightedRulesHtml}
          <div class="overflow-x-auto rounded-md border border-border text-xs [&>pre]:p-3 [&>pre]:font-mono">
            <!-- eslint-disable-next-line svelte/no-at-html-tags -->
            {@html highlightedRulesHtml}
          </div>
        {:else}
          <pre
            class="overflow-x-auto rounded-md border border-border bg-muted/50 p-3 font-mono text-xs text-foreground"
          >{rulesSourceText}</pre>
        {/if}
      </Card>
    {/if}

    <!-- 9. Container Info -->
    {#if route.container}
      <Card title={i18n.t('routes.cards.containerInfo')} class="xl:col-span-2">
        <div class="space-y-3">
          {#if route.container.errors}
            <GoDoxyErrorAlert error={route.container.errors} />
          {/if}
          <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-xs">
            <dt class="text-muted-foreground">{i18n.t('routes.cards.containerName')}</dt>
            <dd class="font-mono text-foreground">{route.container.container_name}</dd>

            <dt class="text-muted-foreground">{i18n.t('routes.cards.containerId')}</dt>
            <dd class="font-mono text-foreground" title={route.container.container_id}>
              {route.container.container_id.slice(0, 12)}
            </dd>

            <dt class="text-muted-foreground">{i18n.t('routes.cards.image')}</dt>
            <dd class="break-all font-mono text-foreground">{formatImage(route.container.image)}</dd>

            <dt class="text-muted-foreground">{i18n.t('routes.cards.state')}</dt>
            <dd>
              <Badge variant={route.container.running ? 'success' : 'muted'}>
                {route.container.state}
              </Badge>
            </dd>

            {#if route.container.docker_cfg?.url}
              <dt class="text-muted-foreground">{i18n.t('routes.cards.dockerUrl')}</dt>
              <dd class="break-all font-mono text-foreground">{route.container.docker_cfg.url}</dd>
            {/if}

            {#if route.container.public_hostname}
              <dt class="text-muted-foreground">{i18n.t('routes.cards.publicHostname')}</dt>
              <dd class="break-all font-mono text-foreground">{route.container.public_hostname}</dd>
            {/if}

            {#if route.container.private_hostname}
              <dt class="text-muted-foreground">{i18n.t('routes.cards.privateHostname')}</dt>
              <dd class="break-all font-mono text-foreground">{route.container.private_hostname}</dd>
            {/if}

            {#if route.container.exclude && route.container.exclude !== 'none'}
              <dt class="text-muted-foreground">{i18n.t('routes.cards.excludeMode')}</dt>
              <dd><Badge variant="warning">{route.container.exclude}</Badge></dd>
            {/if}

            {#if route.container.network}
              <dt class="text-muted-foreground">{i18n.t('routes.cards.network')}</dt>
              <dd class="font-mono">
                {route.container.network}
                {#if route.container.is_host_network_mode}
                  <Badge variant="muted" class="ml-1 text-[10px]">host</Badge>
                {/if}
              </dd>
            {/if}

            {#if containerPublicPorts.length > 0 || containerPrivatePorts.length > 0}
              <dt class="text-muted-foreground">{i18n.t('routes.cards.ports')}</dt>
              <dd class="flex flex-wrap gap-1 font-mono tabular-nums">
                {#each containerPublicPorts as [port, mapping] (`pub:${port}`)}
                  <Badge variant="outline" class="text-[10px]">
                    {mapping.IP ? `${mapping.IP}:` : ''}{mapping.PublicPort}→{mapping.PrivatePort}/{mapping.Type}
                  </Badge>
                {/each}
                {#each containerPrivatePorts as [port, mapping] (`priv:${port}`)}
                  <Badge variant="muted" class="text-[10px]">
                    {mapping.PrivatePort}/{mapping.Type}
                  </Badge>
                {/each}
              </dd>
            {/if}

            {#if containerMounts.length > 0}
              <dt class="text-muted-foreground">{i18n.t('routes.cards.mounts')}</dt>
              <dd class="space-y-1 font-mono text-[11px]">
                {#each containerMounts as [src, dst] (src)}
                  <div class="break-all text-muted-foreground">{src} → {dst}</div>
                {/each}
              </dd>
            {/if}

            {#if containerLabels.length > 0}
              <dt class="text-muted-foreground">{i18n.t('routes.cards.labels')}</dt>
              <dd class="max-h-40 space-y-1 overflow-y-auto rounded border border-border bg-muted/40 p-2 font-mono text-[11px]">
                {#each containerLabels as [k, v] (k)}
                  <div class="break-all">
                    <span class="text-muted-foreground">{k}=</span><span class="text-foreground">{v}</span>
                  </div>
                {/each}
              </dd>
            {/if}
          </dl>
        </div>
      </Card>
    {/if}

    <!-- 10. Proxmox Info -->
    {#if route.proxmox}
      <Card title={i18n.t('routes.cards.proxmoxInfo')}>
        <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-xs tabular-nums">
          <dt class="text-muted-foreground">{i18n.t('routes.cards.node')}</dt>
          <dd class="font-mono text-foreground">{route.proxmox.node}</dd>

          <dt class="text-muted-foreground">VMID</dt>
          <dd class="font-mono text-foreground">{route.proxmox.vmid}</dd>

          {#if route.proxmox.vmname}
            <dt class="text-muted-foreground">{i18n.t('routes.cards.vmName')}</dt>
            <dd class="font-mono text-foreground">{route.proxmox.vmname}</dd>
          {/if}

          {#if route.proxmox.files && route.proxmox.files.length > 0}
            <dt class="text-muted-foreground">{i18n.t('routes.cards.files')}</dt>
            <dd class="flex flex-wrap gap-1">
              {#each route.proxmox.files as file (file)}
                <Badge variant="muted" class="font-mono text-[10px]">{file}</Badge>
              {/each}
            </dd>
          {/if}

          {#if route.proxmox.services && route.proxmox.services.length > 0}
            <dt class="text-muted-foreground">{i18n.t('routes.cards.services')}</dt>
            <dd class="flex flex-wrap gap-1">
              {#each route.proxmox.services as svc (svc)}
                <Badge variant="muted" class="font-mono text-[10px]">{svc}</Badge>
              {/each}
            </dd>
          {/if}
        </dl>
      </Card>
    {/if}

    <!-- 11. Load Balancer & Pool Servers -->
    {#if lbConfig || poolEntries.length > 0}
      <Card title={i18n.t('routes.cards.loadBalancer')}>
        <div class="space-y-3 text-xs">
          {#if lbConfig}
            <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 tabular-nums">
              {#if lbConfig.link}
                <dt class="text-muted-foreground">{i18n.t('routes.cards.link')}</dt>
                <dd class="font-mono">{lbConfig.link}</dd>
              {/if}
              {#if lbConfig.mode}
                <dt class="text-muted-foreground">{i18n.t('routes.cards.mode')}</dt>
                <dd class="font-mono">{lbConfig.mode}</dd>
              {/if}
              <dt class="text-muted-foreground">{i18n.t('routes.cards.weight')}</dt>
              <dd class="font-mono">{lbConfig.weight}</dd>
              {#if lbConfig.priority !== undefined}
                <dt class="text-muted-foreground">{i18n.t('routes.cards.priority')}</dt>
                <dd class="font-mono">{lbConfig.priority}</dd>
              {/if}
              {#if lbConfig.prefer_local !== undefined}
                <dt class="text-muted-foreground">{i18n.t('routes.cards.preferLocal')}</dt>
                <dd>{boolBadge(lbConfig.prefer_local)}</dd>
              {/if}
              {#if lbConfig.failback_delay !== undefined && lbConfig.failback_delay > 0}
                <dt class="text-muted-foreground">{i18n.t('routes.cards.failbackDelay')}</dt>
                <dd class="font-mono">{formatGoDuration(lbConfig.failback_delay)}</dd>
              {/if}
              {#if lbConfig.retry_on_connect !== undefined}
                <dt class="text-muted-foreground">{i18n.t('routes.cards.retryOnConnect')}</dt>
                <dd>{boolBadge(lbConfig.retry_on_connect)}</dd>
              {/if}
              <dt class="text-muted-foreground">{i18n.t('routes.cards.sticky')}</dt>
              <dd>
                {boolBadge(lbConfig.sticky)}
                {#if lbConfig.sticky && lbConfig.sticky_max_age > 0}
                  <span class="ml-1 font-mono text-muted-foreground">
                    ({formatGoDuration(lbConfig.sticky_max_age)})
                  </span>
                {/if}
              </dd>
            </dl>
            {#if lbOptionsYaml}
              <div class="space-y-1">
                <div class="font-medium text-muted-foreground">{i18n.t('routes.cards.options')}</div>
                <pre
                  class="max-h-36 overflow-auto rounded border border-border bg-muted/40 p-2 font-mono text-[11px] text-foreground"
                >{lbOptionsYaml}</pre>
              </div>
            {/if}
          {/if}

          {#if poolEntries.length > 0}
            <div class="space-y-1.5">
              <div class="font-medium text-muted-foreground">{i18n.t('routes.cards.poolServers')}</div>
              <div class="space-y-1">
                {#each poolEntries as entry (entry.key)}
                  <div class="flex items-center justify-between gap-2 rounded border border-border bg-muted/40 px-2.5 py-1.5 tabular-nums">
                    <div class="min-w-0">
                      <div class="flex min-w-0 items-center gap-1.5">
                        <span class="truncate font-mono font-medium text-foreground">{entry.name}</span>
                        {#if entry.priority !== null}
                          <Badge variant="muted" class="shrink-0 font-mono text-[10px]">
                            P{entry.priority}
                          </Badge>
                        {/if}
                        {#if entry.isLocal}
                          <Badge variant="outline" class="shrink-0 text-[10px]">
                            {i18n.t('routes.cards.local')}
                          </Badge>
                        {/if}
                      </div>
                      {#if entry.url}
                        <div class="truncate font-mono text-[10px] text-muted-foreground">{entry.url}</div>
                      {/if}
                      {#if entry.detail}
                        <div class="truncate text-[10px] text-destructive">{entry.detail}</div>
                      {/if}
                    </div>
                    <div class="flex shrink-0 items-center gap-2">
                      {#if entry.uptime !== null && entry.uptime > 0}
                        <span class="font-mono text-[10px] text-muted-foreground">
                          {formatGoDuration(entry.uptime * 1e9)}
                        </span>
                      {/if}
                      {#if entry.latency !== null}
                        <span class="font-mono text-[10px] text-muted-foreground">
                          {Math.round(entry.latency)}ms
                        </span>
                      {/if}
                      <HealthBadge status={entry.status} />
                    </div>
                  </div>
                {/each}
              </div>
            </div>
          {/if}
        </div>
      </Card>
    {/if}

    <!-- 12. Middlewares (formatted YAML) -->
    {#if middlewaresYaml}
      <Card title={i18n.t('routes.cards.middlewares')}>
        <pre
          class="max-h-64 overflow-auto rounded-md border border-border bg-muted/40 p-3 font-mono text-xs text-foreground"
        >{middlewaresYaml}</pre>
      </Card>
    {/if}

    <!-- 13. Additional Config (Idlewatcher & Access Log) -->
    {#if route.idlewatcher || route.access_log}
      <Card title={i18n.t('routes.cards.additionalConfig')}>
        <div class="space-y-3 text-xs">
          {#if route.idlewatcher}
            <div class="space-y-1.5">
              <div class="font-semibold text-foreground">{i18n.t('routes.cards.idlewatcher')}</div>
              <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 tabular-nums">
                <dt class="text-muted-foreground">{i18n.t('routes.cards.idleTimeout')}</dt>
                <dd class="font-mono">{formatGoDuration(route.idlewatcher.idle_timeout)}</dd>

                <dt class="text-muted-foreground">{i18n.t('routes.cards.wakeTimeout')}</dt>
                <dd class="font-mono">{formatGoDuration(route.idlewatcher.wake_timeout)}</dd>

                <dt class="text-muted-foreground">{i18n.t('routes.cards.stopTimeout')}</dt>
                <dd class="font-mono">{formatGoDuration(route.idlewatcher.stop_timeout)}</dd>

                {#if route.idlewatcher.stop_method}
                  <dt class="text-muted-foreground">{i18n.t('routes.cards.stopMethod')}</dt>
                  <dd class="font-mono">{route.idlewatcher.stop_method}</dd>
                {/if}

                {#if route.idlewatcher.start_endpoint}
                  <dt class="text-muted-foreground">{i18n.t('routes.cards.startEndpoint')}</dt>
                  <dd class="font-mono">{route.idlewatcher.start_endpoint}</dd>
                {/if}

                {#if route.idlewatcher.depends_on && route.idlewatcher.depends_on.length > 0}
                  <dt class="text-muted-foreground">{i18n.t('routes.cards.dependsOn')}</dt>
                  <dd class="flex flex-wrap gap-1">
                    {#each route.idlewatcher.depends_on as dep (dep)}
                      <Badge variant="muted" class="font-mono text-[10px]">{dep}</Badge>
                    {/each}
                  </dd>
                {/if}
              </dl>
            </div>
          {/if}

          {#if accessLogYaml}
            <div class="space-y-1.5">
              <div class="font-semibold text-foreground">{i18n.t('routes.cards.accessLog')}</div>
              <pre
                class="max-h-48 overflow-auto rounded-md border border-border bg-muted/40 p-2.5 font-mono text-[11px] text-foreground"
              >{accessLogYaml}</pre>
            </div>
          {/if}
        </div>
      </Card>
    {/if}
  </div>
</div>

