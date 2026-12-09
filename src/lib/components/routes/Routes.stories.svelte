<script module lang="ts">
  import { defineMeta } from '@storybook/sveltekit'
  import { fn } from 'storybook/test'
  import type {
    Container,
    HealthJSON,
    ProxmoxNodeStats,
    RouteStatus,
    RouteUptimeAggregate,
    RouteWithPublicURLs,
    TimeDuration,
  } from '@/lib/api'
  import type { RoutesDisplaySettings } from '@/lib/persisted.svelte'
  import type { ComponentProps } from 'svelte'
  import {
    getDockerActionAvailability,
    getProxmoxActionAvailability,
  } from '@/lib/container-control'
  import {
    parseProxmoxLxcStats,
    type ComputedDockerStats,
    type ParsedProxmoxLxcStats,
  } from '@/lib/stats-utils'
  import ContainerControlsView from './ContainerControlsView.svelte'
  import RouteDetailWorkspaceView from './RouteDetailWorkspaceView.svelte'
  import RouteLatencyChart from './RouteLatencyChart.svelte'
  import RouteLogsCardView from './RouteLogsCardView.svelte'
  import RouteStatsBarView from './RouteStatsBarView.svelte'
  import RoutesSidebarView from './RoutesSidebarView.svelte'
  import RouteUptimeBar from './RouteUptimeBar.svelte'

  const { Story } = defineMeta({
    title: 'Routes/Telemetry & Inspection',
    tags: ['autodocs'],
  })

  // ---------------------------------------------------------------------------
  // Fixture helpers
  // ---------------------------------------------------------------------------

  const nowSec = Math.floor(Date.now() / 1000)
  const MiB = 1024 ** 2
  const GiB = 1024 ** 3
  const SECOND_NS = 1_000_000_000

  /** Deterministic noise in [0, 1) so fixtures look organic but render identically on every run. */
  function noise(seed: number): number {
    const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453
    return x - Math.floor(x)
  }

  function round2(n: number): number {
    return Math.round(n * 100) / 100
  }

  /** 64-char hex ID derived from the name, shaped like a real Docker container ID. */
  function fakeContainerId(name: string): string {
    let out = ''
    for (let i = 0; out.length < 64; i += 1) {
      out += Math.floor(noise(name.length * 31 + i + name.charCodeAt(i % name.length)) * 16).toString(16)
    }
    return out
  }

  /** Builds `count` samples ending now, `stepSec` apart, oldest first (the order the API sends). */
  function buildStatuses(
    count: number,
    stepSec: number,
    sample: (idx: number) => { status?: RouteStatus['status']; latency: number }
  ): RouteStatus[] {
    return Array.from({ length: count }, (_, idx) => {
      const { status = 'healthy', latency } = sample(idx)
      return {
        timestamp: nowSec - (count - 1 - idx) * stepSec,
        status,
        latency: status === 'unhealthy' || status === 'napping' ? 0 : round2(latency),
      }
    })
  }

  /** Aggregates statuses the way the backend does: unknown samples are ignored. */
  function aggregate(alias: string, statuses: RouteStatus[]): RouteUptimeAggregate {
    const counted = statuses.filter((s) => s.status !== 'unknown')
    const total = counted.length || 1
    const up = counted.filter((s) => s.status === 'healthy').length
    const idle = counted.filter((s) => s.status === 'napping' || s.status === 'starting').length
    return {
      alias,
      uptime: up / total,
      idle: idle / total,
      downtime: (counted.length - up - idle) / total,
      avg_latency: counted.reduce((sum, s) => sum + s.latency, 0) / total,
      current_status: statuses.at(-1)?.status ?? 'unknown',
      statuses,
    }
  }

  function health(
    name: string,
    status: HealthJSON['status'],
    overrides: Partial<HealthJSON> = {}
  ): HealthJSON {
    return {
      name,
      status,
      latency: status === 'healthy' ? 2.4 : 0,
      uptime: status === 'healthy' ? 86400 * 6 + 3600 * 5 : 0,
      started: nowSec - 86400 * 6,
      lastSeen: nowSec - 4,
      detail: '',
      url: '',
      config: {
        disable: false,
        interval: 5 * SECOND_NS,
        timeout: 5 * SECOND_NS,
        path: '/',
        retries: 3,
        use_get: false,
      },
      ...overrides,
    }
  }

  const baseRoute: Omit<RouteWithPublicURLs, 'alias' | 'health'> = {
    agent: '',
    disable_compression: false,
    homepage: {
      name: '',
      category: '',
      description: '',
      icon: '',
      url: '',
      show: true,
      favorite: false,
    },
    host: '',
    inbound_mtls_profile: '',
    index: '',
    max_conns_per_host: 0,
    no_tls_verify: false,
    port: { listening: 0, proxy: 80 },
    purl: '',
    relay_proxy_protocol_header: false,
    response_header_timeout: 0,
    root: '',
    scheme: 'http',
    spa: false,
    ssl_certificate: '',
    ssl_certificate_key: '',
    ssl_protocols: [],
    ssl_server_name: '',
    ssl_trusted_certificate: '',
    tls_termination: false,
  }

  function makeRoute(
    alias: string,
    overrides: Partial<RouteWithPublicURLs> & { status?: HealthJSON['status'] } = {}
  ): RouteWithPublicURLs {
    const { status = 'healthy', ...rest } = overrides
    return {
      ...baseRoute,
      alias,
      health: health(alias, status),
      ...rest,
      homepage: { ...baseRoute.homepage, ...rest.homepage },
    }
  }

  function makeContainer(
    name: string,
    image: { author?: string; name: string; tag: string },
    overrides: Partial<Container> = {}
  ): Container {
    return {
      agent: {
        addr: '',
        name: '',
        runtime: 'docker',
        supports_tcp_stream: true,
        supports_udp_stream: true,
        version: 'v0.20.1',
      },
      aliases: [name],
      container_id: fakeContainerId(name),
      container_name: name,
      docker_cfg: {
        url: 'unix:///var/run/docker.sock',
        tls: { ca_file: '' },
      },
      errors: '',
      exclude: 'none',
      idlewatcher_config: {} as Container['idlewatcher_config'],
      image: { author: image.author ?? '', name: image.name, tag: image.tag, sha256: '', version: image.tag },
      is_explicit: true,
      is_host_network_mode: false,
      labels: {},
      mounts: {},
      network: 'proxy',
      private_hostname: '',
      private_ports: {},
      public_hostname: '',
      public_ports: {},
      running: true,
      state: 'running',
      ...overrides,
    }
  }

  // ---------------------------------------------------------------------------
  // Uptime history fixtures (one sample per minute unless noted)
  // ---------------------------------------------------------------------------

  /** Steady 1-3 ms LAN service with a 38 ms spike (cold cache after a deploy). */
  const steadyStatuses = buildStatuses(90, 60, (idx) => ({
    latency: 1.6 + Math.sin(idx / 7) * 0.5 + noise(idx) * 0.9 + (idx === 61 ? 36 : idx === 62 ? 9 : 0),
  }))

  /** Busier media server: 8-25 ms with periodic transcode load and a 2-sample outage. */
  const variableStatuses = buildStatuses(120, 30, (idx) => {
    if (idx === 47 || idx === 48) return { status: 'unhealthy', latency: 0 }
    return { latency: 11 + Math.sin(idx / 9) * 4 + noise(idx + 7) * 6 + (idx % 40 > 34 ? 9 : 0) }
  })

  /** Idle-watched container: healthy, sleeps, wakes on demand (starting spike), sleeps again. */
  const nappingStatuses = buildStatuses(72, 60, (idx) => {
    if (idx >= 18 && idx < 41) return { status: 'napping', latency: 0 }
    if (idx === 41) return { status: 'starting', latency: 1840 }
    if (idx === 42) return { status: 'starting', latency: 420 }
    if (idx >= 58) return { status: 'napping', latency: 0 }
    return { latency: 3.2 + noise(idx + 3) * 2.1 }
  })

  /** Flapping upstream that has been down for the last 12 minutes. */
  const failingStatuses = buildStatuses(60, 60, (idx) => {
    if (idx >= 48 || idx === 20 || idx === 21 || idx === 33) return { status: 'unhealthy', latency: 0 }
    return { latency: 45 + noise(idx + 11) * 60 + (idx === 31 ? 260 : 0) }
  })

  /** Health monitor offline for a stretch (unknown samples leave gaps in the uptime bar). */
  const gappyStatuses = buildStatuses(60, 60, (idx) => {
    if (idx >= 14 && idx < 26) return { status: 'unknown', latency: 0 }
    return { latency: 4.5 + Math.cos(idx / 5) * 1.5 + noise(idx + 19) * 1.2 }
  })

  // ---------------------------------------------------------------------------
  // Featured routes
  // ---------------------------------------------------------------------------

  const grafanaRoute = makeRoute('grafana', {
    host: '172.20.0.14',
    port: { listening: 0, proxy: 3000 },
    purl: 'http://172.20.0.14:3000',
    public_urls: ['https://grafana.home.arpa', 'https://grafana.example.com'],
    provider: 'docker@local',
    homepage: {
      name: 'Grafana',
      category: 'Monitoring',
      description: 'Cluster metrics and alerting dashboards',
      icon: '@selfhst/grafana.svg',
      url: 'https://grafana.example.com',
      show: true,
      favorite: true,
    },
    container: makeContainer(
      'grafana',
      { author: 'grafana', name: 'grafana-oss', tag: '11.4.0' },
      {
        private_hostname: '172.20.0.14',
        public_hostname: '10.0.1.5',
        private_ports: { '3000': { IP: '', PrivatePort: 3000, PublicPort: 0, Type: 'tcp' } },
        mounts: {
          '/srv/grafana/data': '/var/lib/grafana',
          '/srv/grafana/provisioning': '/etc/grafana/provisioning',
        },
        labels: {
          'proxy.aliases': 'grafana',
          'proxy.grafana.port': '3000',
          'proxy.grafana.healthcheck.path': '/api/health',
          'proxy.grafana.homepage.category': 'Monitoring',
          'com.docker.compose.project': 'observability',
        },
      }
    ),
    health: health('grafana', 'healthy', {
      latency: 1.9,
      detail: 'HTTP 200 OK',
      url: 'http://172.20.0.14:3000/api/health',
    }),
    healthcheck: {
      disable: false,
      interval: 5 * SECOND_NS,
      timeout: 3 * SECOND_NS,
      path: '/api/health',
      retries: 3,
      use_get: true,
      silence: ['Sat 02:00-04:00'],
    },
    middlewares: {
      cidr_whitelist: { allow: ['10.0.0.0/8', '192.168.0.0/16'], status_code: 403 },
      set_x_forwarded: {},
    },
    rules: [
      { name: 'allow internal', on: 'remote 10.0.0.0/8 | remote 192.168.0.0/16', do: 'pass' },
      { name: 'deny external', on: 'default', do: 'error 403 "Internal dashboard only"' },
    ],
  })

  const jellyfinRoute = makeRoute('jellyfin', {
    status: 'napping',
    host: '172.20.0.20',
    port: { listening: 0, proxy: 8096 },
    purl: 'http://172.20.0.20:8096',
    public_urls: ['https://jellyfin.example.com'],
    provider: 'docker@nas-01',
    agent: 'nas-01',
    homepage: {
      name: 'Jellyfin',
      category: 'Media',
      description: 'Movies and TV for the household',
      icon: '@selfhst/jellyfin.svg',
      url: 'https://jellyfin.example.com',
      show: true,
      favorite: true,
    },
    container: makeContainer(
      'jellyfin',
      { author: 'jellyfin', name: 'jellyfin', tag: '10.10.3' },
      {
        running: false,
        state: 'exited',
        private_hostname: '172.20.0.20',
        mounts: { '/mnt/media': '/media', '/srv/jellyfin/config': '/config' },
      }
    ),
    health: health('jellyfin', 'napping', { detail: 'container stopped by idlewatcher' }),
    idlewatcher: {
      depends_on: ['jellyfin-db'],
      docker: {} as NonNullable<RouteWithPublicURLs['idlewatcher']>['docker'],
      proxmox: {} as NonNullable<RouteWithPublicURLs['idlewatcher']>['proxmox'],
      // Generated TimeDuration is a unit-constant union; real configs carry arbitrary ns counts.
      idle_timeout: (30 * 60 * SECOND_NS) as TimeDuration,
      wake_timeout: (30 * SECOND_NS) as TimeDuration,
      stop_timeout: (15 * SECOND_NS) as TimeDuration,
      stop_method: 'stop',
      stop_signal: '',
      start_endpoint: '',
      no_loading_page: false,
    },
  })

  const homeAssistantRoute = makeRoute('hass', {
    host: '10.0.1.31',
    port: { listening: 0, proxy: 8123 },
    purl: 'http://10.0.1.31:8123',
    public_urls: ['https://hass.example.com'],
    provider: 'proxmox@pve-01',
    homepage: {
      name: 'Home Assistant',
      category: 'Home',
      description: 'Automations, sensors and dashboards',
      icon: '@selfhst/home-assistant.svg',
      url: 'https://hass.example.com',
      show: true,
      favorite: false,
    },
    proxmox: {
      node: 'pve-01',
      vmid: 112,
      vmname: 'homeassistant',
      files: [],
      services: ['home-assistant'],
    },
    health: health('hass', 'healthy', { latency: 6.3, detail: 'HTTP 200 OK' }),
  })

  const pihole = makeRoute('pihole', {
    host: '10.0.1.35',
    port: { listening: 0, proxy: 80 },
    purl: 'http://10.0.1.35:80',
    public_urls: ['https://pihole.home.arpa'],
    provider: 'proxmox@pve-01',
    homepage: {
      name: 'Pi-hole',
      category: 'Network',
      description: 'DNS sinkhole',
      icon: '@selfhst/pi-hole.svg',
      url: '',
      show: true,
      favorite: false,
    },
    proxmox: {
      node: 'pve-01',
      vmid: 115,
      vmname: 'pihole',
      files: ['/var/log/pihole/pihole.log', '/var/log/pihole/FTL.log'],
      services: [],
    },
  })

  const pveNodeRoute = makeRoute('pve', {
    scheme: 'https',
    host: '10.0.1.2',
    port: { listening: 0, proxy: 8006 },
    purl: 'https://10.0.1.2:8006',
    public_urls: ['https://pve.home.arpa'],
    provider: 'proxmox@pve-01',
    no_tls_verify: true,
    homepage: {
      name: 'Proxmox VE',
      category: 'Infrastructure',
      description: 'Hypervisor web console',
      icon: '@selfhst/proxmox.svg',
      url: '',
      show: true,
      favorite: false,
    },
    proxmox: { node: 'pve-01', vmid: 0, vmname: '', files: [], services: ['pveproxy', 'pvedaemon'] },
    health: health('pve', 'healthy', { latency: 4.1, detail: 'HTTP 200 OK' }),
  })

  const routerRoute = makeRoute('router', {
    host: '192.168.1.1',
    port: { listening: 0, proxy: 443 },
    scheme: 'https',
    purl: 'https://192.168.1.1:443',
    public_urls: ['https://router.home.arpa'],
    provider: 'file:routes.yml',
    no_tls_verify: true,
    response_header_timeout: 30 * SECOND_NS,
    homepage: {
      name: 'OPNsense',
      category: 'Network',
      description: 'Firewall and router',
      icon: '@selfhst/opnsense.svg',
      url: '',
      show: true,
      favorite: false,
    },
    health: health('router', 'healthy', { latency: 0.8, detail: 'HTTP 200 OK' }),
    healthcheck: {
      disable: false,
      interval: 10 * SECOND_NS,
      timeout: 5 * SECOND_NS,
      path: '/',
      retries: 2,
      use_get: false,
    },
  })

  const legacyApiRoute = makeRoute('legacy-api', {
    status: 'unhealthy',
    host: '10.0.2.40',
    port: { listening: 0, proxy: 8080 },
    purl: 'http://10.0.2.40:8080',
    public_urls: ['https://legacy-api.example.com'],
    provider: 'file:routes.yml',
    health: health('legacy-api', 'unhealthy', {
      detail: 'dial tcp 10.0.2.40:8080: connect: connection refused',
      url: 'http://10.0.2.40:8080/healthz',
      lastSeen: nowSec - 2,
    }),
    healthcheck: {
      disable: false,
      interval: 5 * SECOND_NS,
      timeout: 2 * SECOND_NS,
      path: '/healthz',
      retries: 3,
      use_get: true,
    },
  })

  const uptime = {
    grafana: aggregate('grafana', steadyStatuses),
    jellyfin: aggregate('jellyfin', nappingStatuses),
    hass: aggregate('hass', variableStatuses),
    pihole: aggregate('pihole', gappyStatuses),
    pve: aggregate('pve', steadyStatuses.map((s) => ({ ...s, latency: round2(s.latency * 2.1) }))),
    router: aggregate('router', steadyStatuses.map((s) => ({ ...s, latency: round2(s.latency * 0.4) }))),
    'legacy-api': aggregate('legacy-api', failingStatuses),
  } satisfies Record<string, RouteUptimeAggregate>

  // ---------------------------------------------------------------------------
  // Sidebar list: mixed health, Docker/Proxmox/file providers, excluded, with and without names
  // ---------------------------------------------------------------------------

  function dockerRoute(
    alias: string,
    image: { author?: string; name: string; tag: string },
    homepageName: string,
    status: HealthJSON['status'] = 'healthy',
    extra: Partial<RouteWithPublicURLs> = {}
  ): RouteWithPublicURLs {
    return makeRoute(alias, {
      status,
      provider: 'docker@local',
      homepage: { ...baseRoute.homepage, name: homepageName },
      container: makeContainer(alias, image, {
        running: status !== 'napping',
        state: status === 'napping' ? 'exited' : 'running',
      }),
      ...extra,
    })
  }

  const sidebarRoutes: RouteWithPublicURLs[] = [
    makeRoute('adguard', {
      provider: 'proxmox@pve-01',
      homepage: { ...baseRoute.homepage, name: 'AdGuard Home' },
      proxmox: { node: 'pve-01', vmid: 118, vmname: 'adguard', files: [], services: [] },
    }),
    dockerRoute('audiobookshelf', { author: 'advplyr', name: 'audiobookshelf', tag: '2.17.5' }, 'Audiobookshelf', 'napping'),
    dockerRoute('code', { author: 'linuxserver', name: 'code-server', tag: '4.96.2' }, 'VS Code'),
    dockerRoute('gitea', { author: 'gitea', name: 'gitea', tag: '1.23.1' }, 'Gitea'),
    grafanaRoute,
    homeAssistantRoute,
    dockerRoute('immich', { author: 'immich-app', name: 'immich-server', tag: 'v1.124.2' }, 'Immich', 'starting'),
    jellyfinRoute,
    legacyApiRoute,
    dockerRoute('minio-console', { author: 'minio', name: 'minio', tag: 'RELEASE.2025-01-20' }, '', 'healthy'),
    dockerRoute('node-exporter', { author: 'prom', name: 'node-exporter', tag: 'v1.8.2' }, '', 'unknown', {
      excluded: true,
      excluded_reason: 'no port exposed',
    }),
    dockerRoute('paperless', { author: 'paperless-ngx', name: 'paperless-ngx', tag: '2.14.4' }, 'Paperless-ngx', 'unhealthy'),
    pihole,
    pveNodeRoute,
    dockerRoute('redis', { name: 'redis', tag: '7.4-alpine' }, '', 'unknown', {
      scheme: 'tcp',
      excluded: true,
      excluded_reason: 'excluded by label proxy.exclude=true',
    }),
    routerRoute,
    makeRoute('syncthing', {
      provider: 'file:routes.yml',
      host: '10.0.1.50',
      port: { listening: 0, proxy: 8384 },
    }),
    dockerRoute('vaultwarden', { author: 'vaultwarden', name: 'server', tag: '1.32.7' }, 'Vaultwarden'),
  ]

  const sidebarUptime = new Map<string, RouteUptimeAggregate>(Object.entries(uptime))
  for (const [idx, route] of sidebarRoutes.entries()) {
    if (sidebarUptime.has(route.alias) || route.excluded) continue
    const status = route.health.status === 'error' ? 'unhealthy' : route.health.status
    const base = idx % 3 === 0 ? steadyStatuses : idx % 3 === 1 ? variableStatuses : gappyStatuses
    const statuses = base.map((s, i) =>
      // Last few samples follow the route's current health so badge and bar agree.
      i >= base.length - 6 && status !== 'healthy'
        ? { ...s, status, latency: status === 'starting' ? 900 : 0 }
        : s
    )
    sidebarUptime.set(route.alias, aggregate(route.alias, statuses))
  }

  const defaultDisplaySettings: RoutesDisplaySettings = {
    dockerOnly: false,
    proxmoxOnly: false,
    hideUnknown: false,
    hideExcluded: false,
    hideUptimebar: false,
  }

  // ---------------------------------------------------------------------------
  // Live telemetry samples (shapes match what the stats streams deliver)
  // ---------------------------------------------------------------------------

  const grafanaDockerStats: ComputedDockerStats = {
    cpuPercent: 3.7,
    memoryUsage: 182.4 * MiB,
    memoryLimit: 2 * GiB,
    memoryPercent: (182.4 * MiB) / (2 * GiB) * 100,
    networkRx: 1.42 * GiB,
    networkTx: 318.6 * MiB,
    blockRead: 96.3 * MiB,
    blockWrite: 1.1 * GiB,
  }

  const busyDockerStats: ComputedDockerStats = {
    cpuPercent: 187.4,
    memoryUsage: 3.62 * GiB,
    memoryLimit: 4 * GiB,
    memoryPercent: 90.5,
    networkRx: 48.7 * GiB,
    networkTx: 212.3 * GiB,
    blockRead: 1.9 * 1024 * GiB,
    blockWrite: 14.2 * GiB,
  }

  // Same line format the backend writes: status|cpu|mem used/limit|mem %|net in/out|disk read/write
  const lxcRunningStats = parseProxmoxLxcStats(
    'running|12.4%|1.3GiB/4GiB|32.50%|2.1GiB/684.2MiB|8.4GiB/3.2GiB'
  ) as ParsedProxmoxLxcStats
  const lxcStoppedStats = parseProxmoxLxcStats(
    'stopped|0.0%|0B/2GiB|0.00%|0B/0B|0B/0B'
  ) as ParsedProxmoxLxcStats

  const pveNodeStats: ProxmoxNodeStats = {
    pve_version: 'pve-manager/8.3.2/3e76eec21c4a14a7',
    cpu_usage: '9.8%',
    cpu_model: 'AMD Ryzen 7 5700G with Radeon Graphics',
    kernel_version: '6.8.12-5-pve',
    mem_pct: '61.42%',
    mem_usage: '38.3GiB',
    mem_total: '62.7GiB',
    rootfs_pct: '27.08%',
    rootfs_usage: '25.4GiB',
    rootfs_total: '93.9GiB',
    load_avg_1m: '0.82',
    load_avg_5m: '0.67',
    load_avg_15m: '0.59',
    uptime: '23d4h17m',
  }

  // ---------------------------------------------------------------------------
  // Log fixtures (raw lines as the streams deliver them; the view colorizes)
  // ---------------------------------------------------------------------------

  function isoAgo(sec: number): string {
    return new Date((nowSec - sec) * 1000).toISOString().replace('Z', '123456Z')
  }

  /** Docker logs: RFC 3339 timestamp prefix, mixed logfmt and JSON bodies, one ANSI-colored line. */
  const dockerLogLines = [
    `${isoAgo(240)} logger=settings t=${isoAgo(240).slice(0, 19)}Z level=info msg="Starting Grafana" version=11.4.0 commit=b58701869e`,
    `${isoAgo(239)} logger=sqlstore level=info msg="Connecting to DB" dbtype=sqlite3`,
    `${isoAgo(238)} logger=migrator level=info msg="migrations completed" performed=0 skipped=612 duration=1.84ms`,
    `${isoAgo(236)} logger=http.server level=info msg="HTTP Server Listen" address=[::]:3000 protocol=http`,
    `${isoAgo(180)} {"level":"info","msg":"Request Completed","method":"GET","path":"/api/health","status":200,"remote_addr":"172.20.0.2:51840","elapsed_ms":2}`,
    `${isoAgo(150)} {"level":"info","msg":"Request Completed","method":"GET","path":"/api/dashboards/uid/node-exporter","status":200,"remote_addr":"10.0.1.23:61022","elapsed_ms":38}`,
    `${isoAgo(121)} {"level":"warn","msg":"Slow query","sender":"sqlstore","duration":"1.204s","query":"SELECT * FROM annotation WHERE ..."}`,
    `${isoAgo(96)} {"level":"error","msg":"Request Completed","method":"POST","path":"/api/ds/query","status":502,"error":"Post \\"http://prometheus:9090/api/v1/query_range\\": dial tcp 172.20.0.9:9090: connect: connection refused","elapsed_ms":3004}`,
    `${isoAgo(95)} logger=alerting.scheduler level=warn msg="Alert rule evaluation failed" rule_uid=disk-usage error="datasource unavailable"`,
    `${isoAgo(60)} \x1b[32mINFO\x1b[0m [plugins] plugin grafana-piechart-panel registered`,
    `${isoAgo(42)} logger=alerting.state level=info msg="State changed" rule_uid=disk-usage from=Error to=Normal`,
    `${isoAgo(12)} {"level":"info","msg":"Request Completed","method":"GET","path":"/api/health","status":200,"remote_addr":"172.20.0.2:51840","elapsed_ms":1}`,
  ]

  /** journalctl inside an LXC: syslog timestamp, unit[pid] prefix. */
  const journalLogLines = [
    'Dec 05 19:01:53 homeassistant systemd[1]: Started home-assistant.service - Home Assistant.',
    'Dec 05 19:01:58 homeassistant hass[412]: INFO (MainThread) [homeassistant.bootstrap] Home Assistant initialized in 4.71s',
    'Dec 05 19:02:03 homeassistant hass[412]: INFO (MainThread) [homeassistant.setup] Setting up mqtt',
    'Dec 05 19:02:04 homeassistant hass[412]: [WARN] (MainThread) [homeassistant.components.zha] Coordinator firmware 6.10.3 is outdated',
    'Dec 05 19:05:11 homeassistant hass[412]: [ERROR] (MainThread) [homeassistant.components.unifi] Timeout fetching clients from 10.0.1.1',
    'Dec 05 19:05:41 homeassistant hass[412]: INFO (MainThread) [homeassistant.components.unifi] Connection to 10.0.1.1 restored',
    'Dec 05 19:15:00 homeassistant CRON[2981]: pam_unix(cron:session): session opened for user root(uid=0) by (uid=0)',
    'Dec 05 19:15:00 homeassistant CRON[2981]: pam_unix(cron:session): session closed for user root',
  ]

  /** tail -f on files inside an LXC: plain app log lines without a stream timestamp. */
  const tailLogLines = [
    'Dec  5 19:20:01 dnsmasq[811]: query[A] grafana.example.com from 10.0.1.23',
    'Dec  5 19:20:01 dnsmasq[811]: forwarded grafana.example.com to 1.1.1.1',
    'Dec  5 19:20:01 dnsmasq[811]: reply grafana.example.com is 203.0.113.17',
    'Dec  5 19:20:04 dnsmasq[811]: query[AAAA] telemetry.example-tracker.net from 10.0.1.41',
    'Dec  5 19:20:04 dnsmasq[811]: gravity blocked telemetry.example-tracker.net is ::',
    '[2025-12-05 19:20:09.412 811/T815] [INFO] Compiled 2 allow and 1 deny regex for 14 clients in 0.6 msec',
    '[2025-12-05 19:20:10.002 811/T815] [WARN] Long-term load (15min avg) larger than number of processors: 4.1 > 4',
  ]

  /** A long backlog so the scroll-to-top/bottom control appears. */
  const backlogLogLines = Array.from({ length: 160 }, (_, idx) => {
    const status = idx % 23 === 0 ? 500 : idx % 11 === 0 ? 404 : 200
    const path = ['/', '/api/v1/items', '/static/app.js', '/api/v1/session', '/favicon.ico'][idx % 5]
    return `${isoAgo(600 - idx * 3)} {"level":"${status >= 500 ? 'error' : 'info'}","msg":"request","method":"GET","path":"${path}","status":${status},"elapsed_ms":${Math.round(3 + noise(idx) * 40)}}`
  })

  // ---------------------------------------------------------------------------
  // Story arg shapes and Controls
  // ---------------------------------------------------------------------------

  type StatsArgs = ComponentProps<typeof RouteStatsBarView>
  type LogsArgs = ComponentProps<typeof RouteLogsCardView>
  type ControlsArgs = ComponentProps<typeof ContainerControlsView>
  type SidebarArgs = ComponentProps<typeof RoutesSidebarView>

  interface WorkspaceArgs {
    route: RouteWithPublicURLs
    uptime: RouteUptimeAggregate | null
    /** Response time card skeleton until the first uptime sample arrives. */
    uptimeLoading?: boolean
    uptimePeriod: '5m' | '15m' | '1h' | '1d' | '1mo'
    onPeriodChange: (period: '5m' | '15m' | '1h' | '1d' | '1mo') => void
    /** Stats strip state; null when the route has no Docker or Proxmox source. */
    stats: StatsArgs | null
    /** Log card state; null when the route has no log source. */
    logs: LogsArgs | null
    /** Start/stop/restart state; null when the route has no controllable guest. */
    controls: Omit<ControlsArgs, 'onAction'> | null
  }

  const statusArg = { control: 'inline-radio', options: ['connecting', 'connected', 'offline'] } as const
  const busyActionArg = { control: 'inline-radio', options: [null, 'start', 'stop', 'restart'] } as const
  const sizeArg = { control: 'inline-radio', options: ['sm', 'xs'] } as const
  const periodArg = { control: 'inline-radio', options: ['5m', '15m', '1h', '1d', '1mo'] } as const
  const noControl = { control: false } as const

  const grafanaLogs: LogsArgs = {
    title: 'grafana',
    sourceBadge: 'grafana/grafana-oss:11.4.0',
    status: 'connected',
    lines: dockerLogLines,
  }
  const hassLogs: LogsArgs = {
    title: 'homeassistant (112) · pve-01',
    sourceBadge: 'home-assistant',
    status: 'connected',
    lines: journalLogLines,
  }
  const pveNodeLogs: LogsArgs = {
    title: 'pve-01',
    sourceBadge: 'pveproxy, pvedaemon',
    status: 'connected',
    lines: [
      'Dec 05 18:58:12 pve-01 pveproxy[1822]: worker 30544 finished',
      'Dec 05 18:58:12 pve-01 pveproxy[1822]: starting 1 worker(s)',
      'Dec 05 18:58:12 pve-01 pveproxy[1822]: worker 31207 started',
      'Dec 05 19:00:01 pve-01 pvedaemon[1790]: <root@pam> starting task UPID:pve-01:00007A1C:vzdump::root@pam:',
      'Dec 05 19:03:47 pve-01 pvedaemon[1790]: <root@pam> end task UPID:pve-01:00007A1C:vzdump::root@pam: OK',
      'Dec 05 19:12:30 pve-01 pveproxy[31207]: proxy detected vanished client connection',
    ],
  }
  const jellyfinLogs: LogsArgs = {
    title: 'jellyfin',
    sourceBadge: 'jellyfin/jellyfin:10.10.3',
    status: 'connected',
    lines: [
      `${isoAgo(2400)} [19:20:11] [INF] [12] Emby.Server.Implementations.HttpServer.WebSocketManager: WS "10.0.1.41" closed`,
      `${isoAgo(1802)} [19:30:09] [INF] [1] Main: Received a SIGTERM signal. Jellyfin Server is shutting down`,
      `${isoAgo(1801)} [19:30:10] [INF] [1] Emby.Server.Implementations.ApplicationHost: Disposing CoreAppHost`,
      `${isoAgo(1800)} [19:30:10] [INF] [1] Main: Jellyfin Server stopped`,
    ],
  }
</script>


<!-- RouteStatsBarView: live resource usage strip -->

{#snippet statsBar(args: StatsArgs)}
  <div class="max-w-4xl">
    <RouteStatsBarView {...args} />
  </div>
{/snippet}

<Story
  name="Stats Bar / Docker Running"
  args={{ dockerStats: grafanaDockerStats, hasSource: true }}
  template={statsBar}
/>

<Story
  name="Stats Bar / Docker Under Load"
  args={{ dockerStats: busyDockerStats, hasSource: true }}
  template={statsBar}
/>

<Story
  name="Stats Bar / Proxmox LXC Running"
  args={{ proxmoxLxcStats: lxcRunningStats, hasSource: true }}
  template={statsBar}
/>

<Story
  name="Stats Bar / Proxmox LXC Stopped"
  args={{ proxmoxLxcStats: lxcStoppedStats, hasSource: true }}
  template={statsBar}
/>

<Story
  name="Stats Bar / Proxmox Node"
  args={{ proxmoxNodeStats: pveNodeStats, hasSource: true }}
  template={statsBar}
/>

<Story
  name="Stats Bar / Waiting For First Sample"
  args={{ hasSource: true }}
  template={statsBar}
/>

<Story
  name="Stats Bar / No Telemetry Source"
  args={{ hasSource: false }}
  parameters={{
    docs: {
      description: {
        story: 'Plain upstream routes (no Docker container or Proxmox guest) render no stats strip.',
      },
    },
  }}
  template={statsBar}
/>

<!-- RouteLogsCardView: live log terminal -->

{#snippet logsCard(args: LogsArgs)}
  <div class="max-w-4xl">
    <RouteLogsCardView {...args} />
  </div>
{/snippet}

<Story
  name="Logs / Docker Streaming"
  args={grafanaLogs}
  argTypes={{ status: statusArg }}
  template={logsCard}
/>

<Story
  name="Logs / Proxmox Journal"
  args={hassLogs}
  argTypes={{ status: statusArg }}
  template={logsCard}
/>

<Story
  name="Logs / Proxmox File Tail"
  args={{
    title: 'pihole (115) · pve-01',
    sourceBadge: '/var/log/pihole/pihole.log, /var/log/pihole/FTL.log',
    status: 'connected',
    lines: tailLogLines,
  }}
  argTypes={{ status: statusArg }}
  template={logsCard}
/>

<Story
  name="Logs / Proxmox Node Journal"
  args={pveNodeLogs}
  argTypes={{ status: statusArg }}
  template={logsCard}
/>

<Story
  name="Logs / Long Backlog"
  args={{ ...grafanaLogs, lines: backlogLogLines }}
  argTypes={{ status: statusArg }}
  parameters={{
    docs: {
      description: { story: 'Enough lines to scroll; the round button jumps between top and bottom.' },
    },
  }}
  template={logsCard}
/>

<Story
  name="Logs / Connected, No Output Yet"
  args={{ ...grafanaLogs, lines: [] }}
  argTypes={{ status: statusArg }}
  template={logsCard}
/>

<Story
  name="Logs / Connecting"
  args={{ ...grafanaLogs, status: 'connecting', lines: [] }}
  argTypes={{ status: statusArg }}
  template={logsCard}
/>

<Story
  name="Logs / Stream Offline"
  args={{ ...grafanaLogs, status: 'offline', lines: [] }}
  argTypes={{ status: statusArg }}
  template={logsCard}
/>

<Story
  name="Logs / Offline After Output"
  args={{ ...grafanaLogs, status: 'offline' }}
  argTypes={{ status: statusArg }}
  parameters={{
    docs: {
      description: { story: 'The stream dropped after lines arrived; the buffer stays readable.' },
    },
  }}
  template={logsCard}
/>

<!-- RouteLatencyChart: response time history -->

{#snippet latencyChart(args: ComponentProps<typeof RouteLatencyChart>)}
  <div class="max-w-2xl rounded-lg border bg-card p-4">
    <RouteLatencyChart {...args} />
  </div>
{/snippet}

<Story
  name="Latency / Steady With Spike"
  args={{ statuses: steadyStatuses, height: 190 }}
  argTypes={{ statuses: noControl }}
  template={latencyChart}
/>

<Story
  name="Latency / Variable With Outage"
  args={{ statuses: variableStatuses, height: 190 }}
  argTypes={{ statuses: noControl }}
  template={latencyChart}
/>

<Story
  name="Latency / Wake From Sleep"
  args={{ statuses: nappingStatuses, height: 190 }}
  argTypes={{ statuses: noControl }}
  parameters={{
    docs: {
      description: { story: 'Napping samples report 0 ms; the wake-up shows as a 1.8 s starting spike.' },
    },
  }}
  template={latencyChart}
/>

<Story
  name="Latency / Slow And Failing"
  args={{ statuses: failingStatuses, height: 190 }}
  argTypes={{ statuses: noControl }}
  template={latencyChart}
/>

<Story
  name="Latency / Two Samples"
  args={{ statuses: steadyStatuses.slice(-2), height: 190 }}
  argTypes={{ statuses: noControl }}
  parameters={{
    docs: { description: { story: 'With two or fewer samples the chart draws points.' } },
  }}
  template={latencyChart}
/>

<Story
  name="Latency / Empty"
  args={{ statuses: [], height: 190 }}
  argTypes={{ statuses: noControl }}
  template={latencyChart}
/>

<!-- RouteUptimeBar: recent health samples -->

{#snippet uptimeBar(args: ComponentProps<typeof RouteUptimeBar>)}
  <div class="max-w-lg">
    <RouteUptimeBar {...args} />
  </div>
{/snippet}

<Story
  name="Uptime Bar / Healthy"
  args={{ statuses: steadyStatuses }}
  argTypes={{ statuses: noControl }}
  template={uptimeBar}
/>

<Story
  name="Uptime Bar / Napping And Waking"
  args={{ statuses: nappingStatuses }}
  argTypes={{ statuses: noControl }}
  template={uptimeBar}
/>

<Story
  name="Uptime Bar / Down"
  args={{ statuses: failingStatuses }}
  argTypes={{ statuses: noControl }}
  template={uptimeBar}
/>

<Story
  name="Uptime Bar / Monitor Gap"
  args={{ statuses: gappyStatuses.slice(0, 40) }}
  argTypes={{ statuses: noControl }}
  template={uptimeBar}
/>

<Story
  name="Uptime Bar / Sparse History"
  args={{ statuses: steadyStatuses.slice(-5) }}
  argTypes={{ statuses: noControl }}
  template={uptimeBar}
/>

<Story
  name="Uptime Bar / No History"
  args={{ statuses: [] }}
  argTypes={{ statuses: noControl }}
  template={uptimeBar}
/>

<!-- ContainerControlsView: start / stop / restart -->

{#snippet containerControls(args: ControlsArgs)}
  <ContainerControlsView {...args} />
{/snippet}

<Story
  name="Controls / Docker Running"
  args={{ availability: getDockerActionAvailability('running'), size: 'sm', onAction: fn() }}
  argTypes={{ size: sizeArg, busyAction: busyActionArg }}
  template={containerControls}
/>

<Story
  name="Controls / Docker Stopped"
  args={{ availability: getDockerActionAvailability('exited'), size: 'sm', onAction: fn() }}
  argTypes={{ size: sizeArg, busyAction: busyActionArg }}
  template={containerControls}
/>

<Story
  name="Controls / Restarting"
  args={{
    availability: getDockerActionAvailability('running'),
    busyAction: 'restart',
    size: 'sm',
    onAction: fn(),
  }}
  argTypes={{ size: sizeArg, busyAction: busyActionArg }}
  template={containerControls}
/>

<Story
  name="Controls / Proxmox Running"
  args={{ availability: getProxmoxActionAvailability('running'), size: 'sm', onAction: fn() }}
  argTypes={{ size: sizeArg, busyAction: busyActionArg }}
  template={containerControls}
/>

<Story
  name="Controls / Proxmox Status Pending"
  args={{ availability: getProxmoxActionAvailability(null), size: 'sm', onAction: fn() }}
  argTypes={{ size: sizeArg, busyAction: busyActionArg }}
  parameters={{
    docs: {
      description: { story: 'All actions stay disabled until the first Proxmox stats sample reports the guest status.' },
    },
  }}
  template={containerControls}
/>

<Story
  name="Controls / Compact"
  args={{ availability: getDockerActionAvailability('running'), size: 'xs', onAction: fn() }}
  argTypes={{ size: sizeArg, busyAction: busyActionArg }}
  template={containerControls}
/>

<!-- RoutesSidebarView: route list with search and filters -->

{#snippet sidebar(args: SidebarArgs)}
  <div class="h-[640px] w-[300px] overflow-hidden rounded-lg border bg-card">
    <RoutesSidebarView {...args} />
  </div>
{/snippet}

<Story
  name="Sidebar / Populated"
  args={{
    routes: sidebarRoutes,
    uptimeByAlias: sidebarUptime,
    loaded: true,
    selectedAlias: 'grafana',
    settings: defaultDisplaySettings,
    uptimePeriod: '1h',
    query: '',
    onSelect: fn(),
    onSettingsChange: fn(),
    onUptimePeriodChange: fn(),
  }}
  argTypes={{ routes: noControl, uptimeByAlias: noControl, uptimePeriod: periodArg }}
  template={sidebar}
/>

<Story
  name="Sidebar / Loading"
  args={{
    routes: [],
    uptimeByAlias: new Map(),
    loaded: false,
    settings: defaultDisplaySettings,
    onSelect: fn(),
    onSettingsChange: fn(),
  }}
  argTypes={{ routes: noControl, uptimeByAlias: noControl }}
  template={sidebar}
/>

<Story
  name="Sidebar / No Routes"
  args={{
    routes: [],
    uptimeByAlias: new Map(),
    loaded: true,
    settings: defaultDisplaySettings,
    onSelect: fn(),
    onSettingsChange: fn(),
  }}
  argTypes={{ routes: noControl, uptimeByAlias: noControl }}
  template={sidebar}
/>

<Story
  name="Sidebar / Search Query"
  args={{
    routes: sidebarRoutes,
    uptimeByAlias: sidebarUptime,
    loaded: true,
    settings: defaultDisplaySettings,
    query: 'jel',
    onSelect: fn(),
    onSettingsChange: fn(),
  }}
  argTypes={{ routes: noControl, uptimeByAlias: noControl }}
  template={sidebar}
/>

<Story
  name="Sidebar / Search No Match"
  args={{
    routes: sidebarRoutes,
    uptimeByAlias: sidebarUptime,
    loaded: true,
    settings: defaultDisplaySettings,
    query: 'nextcloud',
    onSelect: fn(),
    onSettingsChange: fn(),
  }}
  argTypes={{ routes: noControl, uptimeByAlias: noControl }}
  template={sidebar}
/>

<Story
  name="Sidebar / Docker Only, Hide Excluded"
  args={{
    routes: sidebarRoutes,
    uptimeByAlias: sidebarUptime,
    loaded: true,
    settings: { ...defaultDisplaySettings, dockerOnly: true, hideExcluded: true },
    onSelect: fn(),
    onSettingsChange: fn(),
  }}
  argTypes={{ routes: noControl, uptimeByAlias: noControl }}
  template={sidebar}
/>

<Story
  name="Sidebar / Proxmox Only"
  args={{
    routes: sidebarRoutes,
    uptimeByAlias: sidebarUptime,
    loaded: true,
    settings: { ...defaultDisplaySettings, proxmoxOnly: true },
    onSelect: fn(),
    onSettingsChange: fn(),
  }}
  argTypes={{ routes: noControl, uptimeByAlias: noControl }}
  template={sidebar}
/>

<Story
  name="Sidebar / Uptime Bars Hidden"
  args={{
    routes: sidebarRoutes,
    uptimeByAlias: sidebarUptime,
    loaded: true,
    selectedAlias: 'legacy-api',
    settings: { ...defaultDisplaySettings, hideUptimebar: true, hideUnknown: true },
    onSelect: fn(),
    onSettingsChange: fn(),
  }}
  argTypes={{ routes: noControl, uptimeByAlias: noControl }}
  template={sidebar}
/>

<!-- RouteDetailWorkspaceView: full route detail page -->

{#snippet workspace(args: WorkspaceArgs)}
  {@const { stats: statsArgs, logs: logsArgs, controls: controlsArgs, ...viewArgs } = args}
  <div class="max-w-5xl">
    <RouteDetailWorkspaceView {...viewArgs}>
      {#snippet controls()}
        {#if controlsArgs}
          <ContainerControlsView {...controlsArgs} onAction={fn()} />
        {/if}
      {/snippet}
      {#snippet stats()}
        {#if statsArgs}
          <RouteStatsBarView {...statsArgs} />
        {/if}
      {/snippet}
      {#snippet logs()}
        {#if logsArgs}
          <RouteLogsCardView {...logsArgs} />
        {/if}
      {/snippet}
    </RouteDetailWorkspaceView>
  </div>
{/snippet}

<Story
  name="Workspace / Docker Route"
  args={{
    route: grafanaRoute,
    uptime: uptime.grafana,
    uptimePeriod: '1h',
    onPeriodChange: fn(),
    stats: { dockerStats: grafanaDockerStats, hasSource: true },
    logs: grafanaLogs,
    controls: { availability: getDockerActionAvailability('running') },
  }}
  argTypes={{ route: noControl, uptime: noControl, uptimePeriod: periodArg }}
  template={workspace}
/>

<Story
  name="Workspace / Proxmox LXC Route"
  args={{
    route: homeAssistantRoute,
    uptime: uptime.hass,
    uptimePeriod: '1d',
    onPeriodChange: fn(),
    stats: { proxmoxLxcStats: lxcRunningStats, hasSource: true },
    logs: hassLogs,
    controls: { availability: getProxmoxActionAvailability('running') },
  }}
  argTypes={{ route: noControl, uptime: noControl, uptimePeriod: periodArg }}
  template={workspace}
/>

<Story
  name="Workspace / Proxmox Node Route"
  args={{
    route: pveNodeRoute,
    uptime: uptime.pve,
    uptimePeriod: '1h',
    onPeriodChange: fn(),
    stats: { proxmoxNodeStats: pveNodeStats, hasSource: true },
    logs: pveNodeLogs,
    controls: null,
  }}
  argTypes={{ route: noControl, uptime: noControl, uptimePeriod: periodArg }}
  template={workspace}
/>

<Story
  name="Workspace / Plain Upstream"
  args={{
    route: routerRoute,
    uptime: uptime.router,
    uptimePeriod: '1h',
    onPeriodChange: fn(),
    stats: null,
    logs: null,
    controls: null,
  }}
  argTypes={{ route: noControl, uptime: noControl, uptimePeriod: periodArg }}
  template={workspace}
/>

<Story
  name="Workspace / Unhealthy Upstream"
  args={{
    route: legacyApiRoute,
    uptime: uptime['legacy-api'],
    uptimePeriod: '1h',
    onPeriodChange: fn(),
    stats: null,
    logs: null,
    controls: null,
  }}
  argTypes={{ route: noControl, uptime: noControl, uptimePeriod: periodArg }}
  template={workspace}
/>

<Story
  name="Workspace / Napping Container"
  args={{
    route: jellyfinRoute,
    uptime: uptime.jellyfin,
    uptimePeriod: '1h',
    onPeriodChange: fn(),
    stats: { hasSource: true },
    logs: { ...jellyfinLogs, status: 'connected' },
    controls: { availability: getDockerActionAvailability('exited') },
  }}
  argTypes={{ route: noControl, uptime: noControl, uptimePeriod: periodArg }}
  parameters={{
    docs: {
      description: {
        story: 'A stopped container sends no stats samples, so the strip keeps its skeleton.',
      },
    },
  }}
  template={workspace}
/>

<Story
  name="Workspace / Telemetry Connecting"
  args={{
    route: grafanaRoute,
    uptime: null,
    uptimeLoading: true,
    uptimePeriod: '1h',
    onPeriodChange: fn(),
    stats: { hasSource: true },
    logs: { ...grafanaLogs, status: 'connecting', lines: [] },
    controls: { availability: getDockerActionAvailability('running') },
  }}
  argTypes={{ route: noControl, uptime: noControl, uptimePeriod: periodArg }}
  parameters={{
    docs: {
      description: {
        story: 'First paint after opening a route: no uptime aggregate, stats or log lines yet.',
      },
    },
  }}
  template={workspace}
/>
