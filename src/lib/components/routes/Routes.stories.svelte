<script module lang="ts">
  import { defineMeta } from '@storybook/sveltekit'
  import type { RouteStatus, RouteUptimeAggregate, RouteWithPublicURLs } from '@/lib/api'
  import ContainerControls from './ContainerControls.svelte'
  import RouteDetailWorkspace from './RouteDetailWorkspace.svelte'
  import RouteLatencyChart from './RouteLatencyChart.svelte'
  import RouteLogsCard from './RouteLogsCard.svelte'
  import RouteStatsBar from './RouteStatsBar.svelte'
  import { RoutesContext, setRoutesContext } from './routes-store.svelte'
  import RoutesSidebar from './RoutesSidebar.svelte'
  import RouteUptimeBar from './RouteUptimeBar.svelte'

  const { Story } = defineMeta({
    title: 'Routes/Telemetry & Inspection',
    tags: ['autodocs'],
  })
</script>

<script lang="ts">
  const nowSec = Math.floor(Date.now() / 1000)

  const healthyStatuses: RouteStatus[] = Array.from({ length: 36 }, (_, idx) => ({
    timestamp: nowSec - (36 - idx) * 60,
    status: 'healthy',
    latency: Math.round((1.6 + Math.sin(idx * 0.45) * 0.7 + (idx % 7 === 0 ? 1.4 : 0)) * 100) / 100,
  }))

  const mixedStatuses: RouteStatus[] = Array.from({ length: 36 }, (_, idx) => ({
    timestamp: nowSec - (36 - idx) * 60,
    status:
      idx === 14 || idx === 15
        ? 'unhealthy'
        : idx >= 22 && idx <= 26
          ? 'napping'
          : idx === 27
            ? 'starting'
            : 'healthy',
    latency:
      idx === 14 || idx === 15
        ? 0
        : Math.round((2.4 + Math.cos(idx * 0.35) * 1.1 + (idx === 27 ? 14 : 0)) * 100) / 100,
  }))

  const baseRouteFields = {
    agent: '',
    disable_compression: false,
    inbound_mtls_profile: '',
    index: '',
    max_conns_per_host: 0,
    no_tls_verify: false,
    relay_proxy_protocol_header: false,
    response_header_timeout: 0,
    root: '',
    spa: false,
    ssl_certificate: '',
    ssl_certificate_key: '',
    ssl_protocols: [],
    ssl_server_name: '',
    ssl_trusted_certificate: '',
    tls_termination: false,
  }

  const grafanaRoute: RouteWithPublicURLs = {
    ...baseRouteFields,
    alias: 'grafana',
    scheme: 'http',
    host: '10.0.1.14',
    port: { listening: 0, proxy: 3000 },
    purl: 'http://10.0.1.14:3000',
    public_urls: ['https://grafana.home.arpa', 'https://grafana.example.com'],
    provider: 'docker',
    homepage: {
      name: 'Grafana',
      category: 'Monitoring',
      description: 'Cluster metrics and alerting dashboards',
      icon: '',
      url: 'https://grafana.home.arpa',
      show: true,
      favorite: true,
    },
    container: {
      agent: {
        addr: '',
        name: '',
        runtime: 'docker',
        supports_tcp_stream: true,
        supports_udp_stream: true,
        version: 'v0.20.1',
      },
      aliases: ['grafana'],
      container_id: 'c8f1a2b3d4e5',
      container_name: 'grafana',
      docker_cfg: {
        url: 'unix:///var/run/docker.sock',
        tls: { ca_file: '', cert_file: '', key_file: '' },
      },
      errors: '',
      exclude: 'none',
      idlewatcher_config: {} as NonNullable<RouteWithPublicURLs['idlewatcher']>,
      image: {
        author: 'grafana',
        name: 'grafana-oss',
        tag: '11.4.0',
        sha256: '',
        version: '11.4.0',
      },
      is_explicit: true,
      is_host_network_mode: false,
      labels: {},
      mounts: {},
      network: 'proxy',
      private_hostname: '10.0.1.14',
      private_ports: {},
      public_hostname: '10.0.1.14',
      public_ports: {},
      running: true,
      state: 'running',
    },
    health: {
      name: 'grafana',
      status: 'healthy',
      latency: 2.1,
      uptime: 86400 * 14,
      started: nowSec - 86400 * 14,
      lastSeen: nowSec,
      detail: '200 OK',
      url: 'http://10.0.1.14:3000/api/health',
      config: {
        disable: false,
        interval: 5_000_000_000,
        timeout: 3_000_000_000,
        path: '/api/health',
        retries: 3,
        use_get: true,
      },
    },
    rules: [
      {
        name: 'allow-internal',
        on: 'remote 10.0.0.0/8 | remote 192.168.0.0/16',
        do: 'pass',
      },
      {
        name: 'deny-external',
        on: 'default',
        do: 'error 403 "Internal dashboard only"',
      },
    ],
  }

  const jellyfinRoute: RouteWithPublicURLs = {
    ...baseRouteFields,
    alias: 'jellyfin',
    scheme: 'http',
    host: '10.0.1.20',
    port: { listening: 0, proxy: 8096 },
    purl: 'http://10.0.1.20:8096',
    public_urls: ['https://jellyfin.home.arpa'],
    provider: 'docker',
    homepage: {
      name: 'Jellyfin',
      category: 'Media',
      description: 'Self-hosted media streaming',
      icon: '',
      url: 'https://jellyfin.home.arpa',
      show: true,
      favorite: false,
    },
    container: {
      ...grafanaRoute.container!,
      aliases: ['jellyfin'],
      container_id: 'a9b8c7d6e5f4',
      container_name: 'jellyfin',
      image: {
        author: 'jellyfin',
        name: 'jellyfin',
        tag: '10.10.3',
        sha256: '',
        version: '10.10.3',
      },
      running: false,
      state: 'exited',
    },
    health: {
      ...grafanaRoute.health,
      name: 'jellyfin',
      status: 'napping',
      latency: 0,
      uptime: 0,
      detail: 'sleeping (idlewatcher)',
    },
  }

  const grafanaUptime: RouteUptimeAggregate = {
    alias: 'grafana',
    avg_latency: 2.14,
    current_status: 'healthy',
    uptime: 0.9982,
    downtime: 0.0018,
    idle: 0,
    statuses: healthyStatuses,
  }

  const jellyfinUptime: RouteUptimeAggregate = {
    alias: 'jellyfin',
    avg_latency: 3.05,
    current_status: 'napping',
    uptime: 0.78,
    downtime: 0.05,
    idle: 0.17,
    statuses: mixedStatuses,
  }

  const routesCtx = new RoutesContext()
  routesCtx.routes = [grafanaRoute, jellyfinRoute]
  routesCtx.routesByAlias.set('grafana', grafanaRoute)
  routesCtx.routesByAlias.set('jellyfin', jellyfinRoute)
  routesCtx.uptimeByAlias.set('grafana', grafanaUptime)
  routesCtx.uptimeByAlias.set('jellyfin', jellyfinUptime)
  routesCtx.loaded = true
  setRoutesContext(routesCtx)
</script>

<Story name="RouteUptimeBar">
  <div class="max-w-lg space-y-5">
    <div class="space-y-1.5">
      <div class="text-xs font-medium text-muted-foreground">Healthy (99.82% uptime)</div>
      <RouteUptimeBar statuses={healthyStatuses} />
    </div>
    <div class="space-y-1.5">
      <div class="text-xs font-medium text-muted-foreground">
        Mixed (healthy, unhealthy, napping, starting)
      </div>
      <RouteUptimeBar statuses={mixedStatuses} />
    </div>
    <div class="space-y-1.5">
      <div class="text-xs font-medium text-muted-foreground">Sparse history (5 samples)</div>
      <RouteUptimeBar statuses={healthyStatuses.slice(-5)} />
    </div>
  </div>
</Story>

<Story name="RouteLatencyChart">
  <div class="max-w-2xl space-y-6">
    <div class="rounded-lg border bg-card p-4">
      <RouteLatencyChart statuses={healthyStatuses} height={200} />
    </div>
    <div class="rounded-lg border bg-card p-4">
      <RouteLatencyChart statuses={[]} height={140} />
    </div>
  </div>
</Story>

<Story name="ContainerControls">
  <div class="space-y-4">
    <div class="flex items-center gap-3">
      <span class="w-32 text-xs text-muted-foreground">Running Docker:</span>
      <ContainerControls route={grafanaRoute} dockerState="running" />
    </div>
    <div class="flex items-center gap-3">
      <span class="w-32 text-xs text-muted-foreground">Stopped Docker:</span>
      <ContainerControls route={jellyfinRoute} dockerState="exited" />
    </div>
    <div class="flex items-center gap-3">
      <span class="w-32 text-xs text-muted-foreground">Compact (xs):</span>
      <ContainerControls route={grafanaRoute} dockerState="running" size="xs" />
    </div>
  </div>
</Story>

<Story name="RoutesSidebar">
  <div class="h-[480px] w-80 overflow-hidden rounded-lg border bg-card">
    <RoutesSidebar />
  </div>
</Story>

<Story name="RouteDetailWorkspace">
  <div class="max-w-4xl">
    <RouteDetailWorkspace route={grafanaRoute} uptime={grafanaUptime} />
  </div>
</Story>

<Story name="RouteStatsBar">
  <div class="max-w-4xl space-y-2">
    <RouteStatsBar route={grafanaRoute} />
    <p class="text-[11px] text-muted-foreground">
      Docker and Proxmox telemetry populates this hairline-divided strip from live stats streams.
    </p>
  </div>
</Story>

<Story name="RouteLogsCard">
  <div class="max-w-4xl">
    <RouteLogsCard route={grafanaRoute} />
  </div>
</Story>
