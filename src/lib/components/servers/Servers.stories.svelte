<script module lang="ts">
  import { defineMeta } from '@storybook/sveltekit'
  import type { ComponentProps } from 'svelte'
  import { fn } from 'storybook/test'
  import type { SystemInfo } from '@/lib/api'
  import type { MetricsPeriod } from '@/lib/persisted.svelte'
  import AddAgentDialogView from './AddAgentDialogView.svelte'
  import { mergeAggregateEntries } from './server-chart-utils'
  import ServerMetricChartView from './ServerMetricChartView.svelte'
  import ServersSidebarView, { type ServersSidebarItem } from './ServersSidebarView.svelte'
  import ServerTelemetryWorkspaceView, {
    type ServerChartFixture,
    type ServerChartKey,
  } from './ServerTelemetryWorkspaceView.svelte'

  const { Story } = defineMeta({
    title: 'Servers/Agents & Telemetry',
    tags: ['autodocs'],
  })

  type ChartViewProps = ComponentProps<typeof ServerMetricChartView>
  type SidebarViewProps = ComponentProps<typeof ServersSidebarView>
  type WorkspaceViewProps = ComponentProps<typeof ServerTelemetryWorkspaceView>
  type DialogViewProps = ComponentProps<typeof AddAgentDialogView>

  const periodOptions: MetricsPeriod[] = ['5m', '15m', '1h', '1d', '1mo']
  const periodArg = { control: 'inline-radio', options: periodOptions } as const
  const temperatureUnitArg = { control: 'inline-radio', options: ['celsius', 'fahrenheit'] } as const
  const unitArg = {
    control: 'select',
    options: ['percent', 'bytes', 'bytes_per_sec', 'iops', 'temperature'],
  } as const

  // Fixed clock so fixtures and axis labels are the same on every render.
  const NOW_SEC = Math.floor(Date.UTC(2025, 5, 18, 14, 30) / 1000)
  const NOW_MS = NOW_SEC * 1000
  const GiB = 1024 ** 3
  const TiB = 1024 ** 4
  const MiB = 1024 ** 2

  // The backend keeps at most 100 samples per period (interval = period / 100).
  const SAMPLE_COUNT = 100
  const PERIOD_SECONDS: Record<MetricsPeriod, number> = {
    '5m': 300,
    '15m': 900,
    '1h': 3600,
    '1d': 86_400,
    '1mo': 30 * 86_400,
  }

  type Row = Record<string, unknown>

  /** Deterministic load curve in roughly [-0.9, 0.9]: a slow trend plus jitter. */
  function wave(i: number, n: number, seed: number): number {
    return (
      Math.sin((i / n) * Math.PI * 3 + seed) * 0.5 +
      Math.sin(i * 0.9 + seed * 3) * 0.25 +
      Math.sin(i * 2.3 + seed) * 0.12
    )
  }

  function round1(v: number): number {
    return Math.round(v * 10) / 10
  }

  function clampPercent(v: number): number {
    return Math.min(100, Math.max(0, v))
  }

  /** Aggregate rows shaped like `/metrics/system_info?aggregate=<mode>` output. */
  function rows(
    period: MetricsPeriod,
    build: (i: number, n: number, elapsedSec: number) => Record<string, number>,
    count = SAMPLE_COUNT
  ): Row[] {
    const step = PERIOD_SECONDS[period] / SAMPLE_COUNT
    return Array.from({ length: count }, (_, i) => ({
      timestamp: Math.round(NOW_SEC - (count - 1 - i) * step),
      ...build(i, count, i * step),
    }))
  }

  function perKey(
    keys: Record<string, number>,
    fnForKey: (base: number, k: number) => number
  ): Record<string, number> {
    return Object.fromEntries(Object.entries(keys).map(([key, base], k) => [key, fnForKey(base, k)]))
  }

  // --- Server profiles: one spec drives both the tiles (SystemInfo) and the charts ---

  interface DiskSpec {
    path: string
    fstype: string
    total: number
    used: number
  }

  interface SensorSpec {
    name: string
    temperature: number
    high: number
    critical: number
  }

  interface ServerSpec {
    seed: number
    cpu: number
    cpuSwing: number
    memTotal: number
    memUsed: number
    memSwing: number
    /** Per block device: read and write bytes/s, IOPS. */
    diskIo: Record<string, { read: number; write: number; iops: number }>
    /** Keyed like the backend `diskKey`: device path, or mountpoint for /dev/root. */
    disks: Record<string, DiskSpec>
    upload: number
    download: number
    bytesSent: number
    bytesRecv: number
    sensors: SensorSpec[]
    gpus?: { name: string; engines: Record<string, number> }[]
  }

  const SPECS = {
    main: {
      seed: 1,
      cpu: 22,
      cpuSwing: 12,
      memTotal: 32 * GiB,
      memUsed: 11.2 * GiB,
      memSwing: 0.9 * GiB,
      diskIo: {
        nvme0n1: { read: 2.4 * MiB, write: 1.1 * MiB, iops: 140 },
        sda: { read: 0.35 * MiB, write: 0.6 * MiB, iops: 18 },
      },
      disks: {
        '/': { path: '/', fstype: 'ext4', total: 512 * GiB, used: 202 * GiB },
        '/dev/sda1': { path: '/srv/media', fstype: 'xfs', total: 4 * TiB, used: 1.6 * TiB },
      },
      // Four-digit KB/s speeds are the widest network readings the sidebar card must fit.
      upload: 1018.6 * 1024,
      download: 1023.4 * 1024,
      bytesSent: 8.9e11,
      bytesRecv: 1.24e12,
      sensors: [
        { name: 'coretemp_package_id_0', temperature: 46, high: 85, critical: 100 },
        { name: 'nvme_composite', temperature: 39, high: 82, critical: 89 },
        { name: 'acpitz', temperature: 31, high: 0, critical: 0 },
      ],
    },
    nas: {
      seed: 2,
      cpu: 48,
      cpuSwing: 20,
      memTotal: 64 * GiB,
      memUsed: 47.5 * GiB,
      memSwing: 2.5 * GiB,
      diskIo: {
        sda: { read: 14 * MiB, write: 5.5 * MiB, iops: 210 },
        sdb: { read: 13 * MiB, write: 5.2 * MiB, iops: 198 },
        sdc: { read: 12.5 * MiB, write: 5.4 * MiB, iops: 202 },
        nvme0n1: { read: 3.1 * MiB, write: 2.2 * MiB, iops: 420 },
      },
      disks: {
        '/': { path: '/', fstype: 'ext4', total: 120 * GiB, used: 38 * GiB },
        tank: { path: '/mnt/tank', fstype: 'zfs', total: 16 * TiB, used: 11.8 * TiB },
      },
      upload: 11.5 * MiB,
      download: 2.1 * MiB,
      bytesSent: 4.2e13,
      bytesRecv: 7.5e12,
      sensors: [
        { name: 'coretemp_package_id_0', temperature: 58, high: 85, critical: 100 },
        { name: 'nvme_composite', temperature: 47, high: 82, critical: 89 },
        { name: 'drivetemp_sda', temperature: 36, high: 55, critical: 60 },
        { name: 'drivetemp_sdb', temperature: 37, high: 55, critical: 60 },
      ],
    },
    gpu: {
      seed: 3,
      cpu: 76,
      cpuSwing: 14,
      memTotal: 128 * GiB,
      memUsed: 104 * GiB,
      memSwing: 6 * GiB,
      diskIo: {
        nvme0n1: { read: 380 * MiB, write: 42 * MiB, iops: 3800 },
      },
      disks: {
        '/': { path: '/', fstype: 'ext4', total: 2 * TiB, used: 1.45 * TiB },
      },
      upload: 0.8 * MiB,
      download: 26 * MiB,
      bytesSent: 2.1e11,
      bytesRecv: 9.6e12,
      sensors: [
        { name: 'coretemp_package_id_0', temperature: 86, high: 85, critical: 100 },
        { name: 'nvme_composite', temperature: 71, high: 82, critical: 89 },
      ],
      gpus: [{ name: 'NVIDIA RTX 4090', engines: { Render: 84, Video: 38 } }],
    },
    noSensors: {
      seed: 4,
      cpu: 9,
      cpuSwing: 6,
      memTotal: 4 * GiB,
      memUsed: 1.4 * GiB,
      memSwing: 0.2 * GiB,
      diskIo: {
        vda: { read: 0.2 * MiB, write: 0.45 * MiB, iops: 24 },
      },
      disks: {
        '/dev/vda1': { path: '/', fstype: 'ext4', total: 80 * GiB, used: 23 * GiB },
      },
      upload: 0.6 * MiB,
      download: 0.25 * MiB,
      bytesSent: 3.4e11,
      bytesRecv: 1.1e11,
      sensors: [],
    },
  } satisfies Record<string, ServerSpec>

  type SpecName = keyof typeof SPECS
  type ServerProfile = SpecName | 'offline' | 'waiting'

  /** Snapshot as `/metrics/all_system_info` reports it. `ago` shifts back for the previous sample. */
  function systemInfo(spec: ServerSpec, ago = 0): SystemInfo {
    const drift = ago === 0 ? 0 : 1
    const cpu = round1(clampPercent(spec.cpu + spec.cpuSwing * wave(SAMPLE_COUNT - 1 - drift, SAMPLE_COUNT, spec.seed)))
    const memUsed = spec.memUsed - drift * spec.memSwing * 0.3
    const netScale = 1 - drift * 0.18
    return {
      timestamp: NOW_SEC - ago,
      cpu_average: cpu,
      memory: {
        total: spec.memTotal,
        used: memUsed,
        available: spec.memTotal - memUsed,
        used_percent: round1((memUsed / spec.memTotal) * 100),
      },
      disks: Object.fromEntries(
        Object.entries(spec.disks).map(([key, d]) => [
          key,
          {
            path: d.path,
            fstype: d.fstype,
            total: d.total,
            used: d.used,
            free: d.total - d.used,
            used_percent: round1((d.used / d.total) * 100),
            inodesUsedPercent: 9.4,
          },
        ])
      ),
      disks_io: Object.fromEntries(
        Object.entries(spec.diskIo).map(([name, io]) => [
          name,
          {
            name,
            iops: io.iops,
            readSpeed: io.read,
            writeSpeed: io.write,
            readBytes: io.read * 86_400 * 9,
            writeBytes: io.write * 86_400 * 9,
            readCount: io.iops * 86_400 * 5,
            writeCount: io.iops * 86_400 * 4,
          },
        ])
      ),
      network: {
        upload_speed: spec.upload * netScale,
        download_speed: spec.download * netScale,
        bytes_sent: spec.bytesSent,
        bytes_recv: spec.bytesRecv,
      },
      sensors: spec.sensors.map((sensor) => ({
        ...sensor,
        temperature: sensor.temperature - drift * 1.5,
      })),
      gpus: spec.gpus ?? null,
    }
  }

  function ok(entries: Row[], secondaryEntries?: Row[]): ServerChartFixture {
    return { entries, secondaryEntries, loaded: true }
  }

  /** Every workspace chart for one server and period, shaped like the live aggregate streams. */
  function chartFixtures(
    spec: ServerSpec,
    period: MetricsPeriod
  ): Partial<Record<ServerChartKey, ServerChartFixture>> {
    const ioScale = (i: number, n: number, k: number) => Math.max(0.05, 1 + wave(i, n, spec.seed + k) * 0.9)
    const totalSec = PERIOD_SECONDS[period]
    const fixtures: Partial<Record<ServerChartKey, ServerChartFixture>> = {
      cpu_average: ok(
        rows(period, (i, n) => ({
          cpu_average: round1(clampPercent(spec.cpu + spec.cpuSwing * wave(i, n, spec.seed))),
        }))
      ),
      memory_usage: ok(
        rows(period, (i, n) => ({
          memory_usage: spec.memUsed + spec.memSwing * wave(i, n, spec.seed + 1),
        }))
      ),
      disks_io_speed: ok(
        rows(period, (i, n) =>
          perKey(
            Object.fromEntries(Object.entries(spec.diskIo).map(([k, v]) => [k, v.read])),
            (base, k) => base * ioScale(i, n, k)
          )
        ),
        rows(period, (i, n) =>
          perKey(
            Object.fromEntries(Object.entries(spec.diskIo).map(([k, v]) => [k, v.write])),
            (base, k) => base * ioScale(i, n, k + 5)
          )
        )
      ),
      disks_iops: ok(
        rows(period, (i, n) =>
          perKey(
            Object.fromEntries(Object.entries(spec.diskIo).map(([k, v]) => [k, v.iops])),
            (base, k) => Math.round(base * ioScale(i, n, k + 2))
          )
        )
      ),
      // Disk usage grows slowly across the window.
      disk_usage: ok(
        rows(period, (_i, _n, elapsed) =>
          perKey(
            Object.fromEntries(Object.entries(spec.disks).map(([k, d]) => [k, d.used])),
            (base) => base * (1 - 0.02 * (1 - elapsed / totalSec))
          )
        )
      ),
      network_speed: ok(
        rows(period, (i, n) => ({
          upload: spec.upload * Math.max(0.05, 1 + wave(i, n, spec.seed + 7) * 0.8),
          download: spec.download * Math.max(0.05, 1 + wave(i, n, spec.seed + 8) * 0.8),
        }))
      ),
      // Transfer counters only increase.
      network_transfer: ok(
        rows(period, (_i, _n, elapsed) => ({
          upload: spec.bytesSent - spec.upload * (totalSec - elapsed),
          download: spec.bytesRecv - spec.download * (totalSec - elapsed),
        }))
      ),
      sensor_temperature: ok(
        spec.sensors.length === 0
          ? []
          : rows(period, (i, n) =>
              Object.fromEntries(
                spec.sensors.map((sensor, k) => [
                  sensor.name,
                  round1(sensor.temperature + 4 * wave(i, n, spec.seed + k)),
                ])
              )
            )
      ),
      gpu_usage: ok(
        !spec.gpus
          ? []
          : rows(period, (i, n) =>
              Object.fromEntries(
                spec.gpus!.flatMap((g) =>
                  Object.entries(g.engines).map(([engine, busy], k) => [
                    `${g.name} ${engine}`,
                    round1(clampPercent(busy + 12 * wave(i, n, spec.seed + k))),
                  ])
                )
              )
            )
      ),
    }
    return fixtures
  }

  /** Every chart of an agent whose telemetry stream failed before data arrived. */
  const OFFLINE_CHARTS: Partial<Record<ServerChartKey, ServerChartFixture>> = Object.fromEntries(
    (
      [
        'cpu_average',
        'memory_usage',
        'disks_io_speed',
        'disks_iops',
        'disk_usage',
        'network_speed',
        'network_transfer',
        'sensor_temperature',
        'gpu_usage',
      ] as const
    ).map((key) => [key, { entries: [], loaded: false, failed: true }])
  )

  // --- Single chart fixtures ---

  const readPrefix = 'Read'
  const writePrefix = 'Write'

  function singleChart(
    profile: SpecName,
    key: ServerChartKey,
    period: MetricsPeriod
  ): Row[] {
    const fixture = chartFixtures(SPECS[profile], period)[key]!
    return fixture.secondaryEntries
      ? mergeAggregateEntries(fixture.entries, fixture.secondaryEntries, readPrefix, writePrefix)
      : fixture.entries
  }
</script>

<script lang="ts">
  // --- Sidebar fixtures ---

  const mainItem = (info: SystemInfo | null = systemInfo(SPECS.main)): ServersSidebarItem => ({
    id: '',
    isMain: true,
    displayName: 'GoDoxy Main',
    subtitle: 'localhost',
    info,
    online: info !== null,
    lastSeenMs: info ? NOW_MS - 1_000 : null,
  })

  function agentItem(
    name: string,
    addr: string,
    runtime: 'docker' | 'podman',
    profile: ServerProfile
  ): ServersSidebarItem {
    const online = profile !== 'offline' && profile !== 'waiting'
    return {
      id: name,
      isMain: false,
      displayName: name,
      subtitle: addr,
      runtime,
      // An offline agent keeps its last sample; the dot and timestamp show it is stale.
      info: profile === 'waiting' ? null : systemInfo(SPECS[profile === 'offline' ? 'noSensors' : profile]),
      online,
      lastSeenMs: profile === 'waiting' ? null : profile === 'offline' ? NOW_MS - 7 * 60_000 : NOW_MS - 2_000,
    }
  }

  const fleet: ServersSidebarItem[] = [
    mainItem(),
    agentItem('nas-01', '10.0.1.50:8890', 'docker', 'nas'),
    agentItem('gpu-worker', '10.0.1.64:8890', 'podman', 'gpu'),
    agentItem('edge-vps', '203.0.113.24:8890', 'docker', 'noSensors'),
  ]

  const fleetWithOffline: ServersSidebarItem[] = [
    mainItem(),
    agentItem('nas-01', '10.0.1.50:8890', 'docker', 'nas'),
    agentItem('backup-pi', '10.0.1.71:8890', 'docker', 'offline'),
    agentItem('lab-node', '10.0.2.15:8890', 'podman', 'waiting'),
  ]

  const largeFleet: ServersSidebarItem[] = [
    mainItem(),
    ...Array.from({ length: 13 }, (_, i) => {
      const profiles: ServerProfile[] = ['nas', 'gpu', 'noSensors', 'nas', 'offline', 'noSensors', 'waiting']
      const names = ['nas', 'gpu', 'vps', 'storage', 'pi', 'edge', 'lab']
      const profile = profiles[i % profiles.length]!
      return agentItem(
        `${names[i % names.length]}-${String(i + 1).padStart(2, '0')}`,
        `10.0.${1 + Math.floor(i / 5)}.${40 + i}:8890`,
        i % 3 === 1 ? 'podman' : 'docker',
        profile
      )
    }),
  ]

  // --- Add agent dialog fixtures ---

  const fakeCert = 'LS0tLS1CRUdJTiBDRVJUSUZJQ0FURS0tLS0tCk1JSUJpekNDQVRHZ0F3SUJBZ0lVSi'
  const fakeKey = 'LS0tLS1CRUdJTiBFQyBQUklWQVRFIEtFWS0tLS0tCk1IY0NBUUVFSUlMZ'

  const composePreview = `services:
  agent:
    image: "ghcr.io/yusing/godoxy-agent:latest"
    container_name: godoxy-agent
    restart: always
    network_mode: host # do not change this
    environment:
      DOCKER_SOCKET: "/var/run/docker.sock"
      RUNTIME: "docker"
      AGENT_NAME: "nas-01"
      AGENT_PORT: "8890"
      AGENT_CA_CERT: "${fakeCert}"
      AGENT_SSL_CERT: "${fakeCert};${fakeKey}"
      EVENTS: true
      PING: true
      VERSION: true
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock
      - ./data:/app/data`

  const installPreview = `AGENT_NAME="backup-pi" \\
  AGENT_PORT="8890" \\
  AGENT_CA_CERT="${fakeCert}" \\
  AGENT_SSL_CERT="${fakeCert};${fakeKey}" \\
  DOCKER_SOCKET="/var/run/docker.sock" \\
  RUNTIME="docker" \\
  sh -c "$(curl -fsSL https://raw.githubusercontent.com/yusing/godoxy/main/scripts/install-agent.sh)"`

  const filledForm = {
    name: 'nas-01',
    host: '10.0.1.50',
    port: '8890',
    containerRuntime: 'docker',
  } as const

  const dialogArgTypes = {
    agentType: { control: 'inline-radio', options: ['docker', 'system'] },
    containerRuntime: { control: 'inline-radio', options: ['docker', 'podman'] },
    generated: { control: 'text' },
    error: { control: 'object' },
  } as const

  // --- Workspace fixtures ---

  type WorkspaceProfile = SpecName | 'offline' | 'loading'

  interface WorkspaceArgs extends Omit<WorkspaceViewProps, 'info' | 'previousInfo' | 'chartData'> {
    /** Which fixture server feeds the tiles and charts. */
    profile: WorkspaceProfile
  }

  function workspaceInfo(profile: WorkspaceProfile): SystemInfo | null {
    return profile === 'offline' || profile === 'loading' ? null : systemInfo(SPECS[profile])
  }

  function workspacePreviousInfo(profile: WorkspaceProfile): SystemInfo | null {
    return profile === 'offline' || profile === 'loading' ? null : systemInfo(SPECS[profile], 3)
  }

  function workspaceCharts(
    profile: WorkspaceProfile,
    period: MetricsPeriod
  ): Partial<Record<ServerChartKey, ServerChartFixture>> {
    if (profile === 'loading') return {}
    if (profile === 'offline') return OFFLINE_CHARTS
    return chartFixtures(SPECS[profile], period)
  }

  const workspaceArgTypes = {
    profile: {
      control: 'select',
      options: ['main', 'nas', 'gpu', 'noSensors', 'offline', 'loading'],
    },
    period: periodArg,
    temperatureUnit: temperatureUnitArg,
  } as const

  const sidebarArgTypes = { temperatureUnit: temperatureUnitArg } as const

  const sidebarHandlers = {
    onSelect: fn(),
    onToggleTemperatureUnit: fn(),
    onAddAgent: fn(),
  }

  const verifyFailedError = {
    message: 'invalid request',
    err: 'dial tcp 10.0.1.50:8890: connect: connection refused',
    status: 400,
  }

  const dialogHandlers = {
    onOpenChange: fn(),
    onEdit: fn(),
    onCreate: fn(),
    onVerify: fn(),
    onCopy: fn(),
  }
</script>

<!-- ServerMetricChartView: one chart, each state and unit -->

{#snippet chart(args: ChartViewProps)}
  <div class="max-w-2xl">
    <ServerMetricChartView {...args} />
  </div>
{/snippet}

<Story
  name="Chart / CPU Percent"
  args={{
    entries: singleChart('main', 'cpu_average', '1h'),
    loaded: true,
    failed: false,
    period: '1h',
    title: 'CPU Usage',
    unit: 'percent',
  }}
  argTypes={{ period: periodArg, unit: unitArg, temperatureUnit: temperatureUnitArg }}
  template={chart}
/>

<Story
  name="Chart / Memory Bytes"
  args={{
    entries: singleChart('nas', 'memory_usage', '1h'),
    loaded: true,
    period: '1h',
    title: 'Memory Usage',
    unit: 'bytes',
  }}
  argTypes={{ period: periodArg, unit: unitArg }}
  template={chart}
/>

<Story
  name="Chart / Disk IO Read and Write"
  args={{
    entries: singleChart('nas', 'disks_io_speed', '1h'),
    loaded: true,
    period: '1h',
    title: 'Disk I/O Speed',
    unit: 'bytes_per_sec',
  }}
  argTypes={{ period: periodArg, unit: unitArg }}
  template={chart}
/>

<Story
  name="Chart / Disk IOPS"
  args={{
    entries: singleChart('gpu', 'disks_iops', '15m'),
    loaded: true,
    period: '15m',
    title: 'Disk IOPS',
    unit: 'iops',
  }}
  argTypes={{ period: periodArg, unit: unitArg }}
  template={chart}
/>

<Story
  name="Chart / Network Speed"
  args={{
    entries: singleChart('gpu', 'network_speed', '5m'),
    loaded: true,
    period: '5m',
    title: 'Network Speed',
    unit: 'bytes_per_sec',
  }}
  argTypes={{ period: periodArg, unit: unitArg }}
  template={chart}
/>

<Story
  name="Chart / Temperature Celsius"
  args={{
    entries: singleChart('nas', 'sensor_temperature', '1h'),
    loaded: true,
    period: '1h',
    title: 'Sensor Temperature',
    unit: 'temperature',
    temperatureUnit: 'celsius',
  }}
  argTypes={{ period: periodArg, unit: unitArg, temperatureUnit: temperatureUnitArg }}
  template={chart}
/>

<Story
  name="Chart / Temperature Fahrenheit"
  args={{
    entries: singleChart('nas', 'sensor_temperature', '1h'),
    loaded: true,
    period: '1h',
    title: 'Sensor Temperature',
    unit: 'temperature',
    temperatureUnit: 'fahrenheit',
  }}
  argTypes={{ period: periodArg, unit: unitArg, temperatureUnit: temperatureUnitArg }}
  template={chart}
/>

<Story
  name="Chart / Disk Usage 24h"
  args={{
    entries: singleChart('nas', 'disk_usage', '1d'),
    loaded: true,
    period: '1d',
    title: 'Disk Usage',
    unit: 'bytes',
  }}
  argTypes={{ period: periodArg, unit: unitArg }}
  template={chart}
/>

<Story
  name="Chart / Network Transfer 30d"
  args={{
    entries: singleChart('nas', 'network_transfer', '1mo'),
    loaded: true,
    period: '1mo',
    title: 'Network Transfer',
    unit: 'bytes',
  }}
  argTypes={{ period: periodArg, unit: unitArg }}
  template={chart}
/>

<Story
  name="Chart / Single Sample"
  args={{
    entries: rows('5m', () => ({ cpu_average: 14.2 }), 1),
    loaded: true,
    period: '5m',
    title: 'CPU Usage',
    unit: 'percent',
  }}
  argTypes={{ period: periodArg, unit: unitArg }}
  template={chart}
/>

<Story
  name="Chart / Loading"
  args={{ entries: [], loaded: false, failed: false, period: '1h', title: 'CPU Usage', unit: 'percent' }}
  argTypes={{ period: periodArg, unit: unitArg }}
  template={chart}
/>

<Story
  name="Chart / No Data"
  args={{ entries: [], loaded: true, period: '1h', title: 'Sensor Temperature', unit: 'temperature' }}
  argTypes={{ period: periodArg, unit: unitArg }}
  template={chart}
/>

<Story
  name="Chart / Unavailable"
  args={{ entries: [], loaded: false, failed: true, period: '1h', title: 'CPU Usage', unit: 'percent' }}
  argTypes={{ period: periodArg, unit: unitArg }}
  template={chart}
/>

<Story
  name="Chart / Hidden When Empty"
  args={{
    entries: [],
    loaded: true,
    period: '1h',
    title: 'GPU Usage',
    unit: 'percent',
    hideWhenEmpty: true,
  }}
  argTypes={{ period: periodArg, unit: unitArg }}
>
  {#snippet template(args)}
    <div class="max-w-2xl space-y-2">
      <ServerMetricChartView {...args} />
      <p class="text-xs text-muted-foreground">
        The GPU chart renders nothing above this line until a GPU reports. Clear
        <code>hideWhenEmpty</code> to see the empty card.
      </p>
    </div>
  {/snippet}
</Story>

<!-- ServerTelemetryWorkspaceView: header, summary tiles, and all charts -->

{#snippet workspace(args: WorkspaceArgs)}
  {@const { profile, ...viewArgs } = args}
  <div class="max-w-6xl bg-background">
    <ServerTelemetryWorkspaceView
      {...viewArgs}
      info={workspaceInfo(profile)}
      previousInfo={workspacePreviousInfo(profile)}
      chartData={workspaceCharts(profile, args.period)}
    />
  </div>
{/snippet}

<Story
  name="Workspace / Main Server"
  args={{
    profile: 'main',
    displayName: 'GoDoxy Main',
    address: 'localhost',
    version: 'v0.20.1',
    period: '1h',
    temperatureUnit: 'celsius',
    onSelectPeriod: fn(),
  }}
  argTypes={workspaceArgTypes}
  template={workspace}
/>

<Story
  name="Workspace / Main Server 30d"
  args={{
    profile: 'main',
    displayName: 'GoDoxy Main',
    address: 'localhost',
    version: 'v0.20.1',
    period: '1mo',
    temperatureUnit: 'celsius',
    onSelectPeriod: fn(),
  }}
  argTypes={workspaceArgTypes}
  template={workspace}
/>

<Story
  name="Workspace / NAS Agent Fahrenheit"
  args={{
    profile: 'nas',
    displayName: 'nas-01',
    address: '10.0.1.50:8890',
    version: 'v0.20.1',
    supportsTcp: true,
    supportsUdp: true,
    period: '1d',
    temperatureUnit: 'fahrenheit',
    onSelectPeriod: fn(),
  }}
  argTypes={workspaceArgTypes}
  template={workspace}
/>

<Story
  name="Workspace / GPU Agent Running Hot"
  args={{
    profile: 'gpu',
    displayName: 'gpu-worker',
    address: '10.0.1.64:8890',
    version: 'v0.20.1',
    supportsTcp: true,
    supportsUdp: false,
    period: '15m',
    temperatureUnit: 'celsius',
    onSelectPeriod: fn(),
  }}
  argTypes={workspaceArgTypes}
  template={workspace}
/>

<Story
  name="Workspace / Agent Without Sensors"
  args={{
    profile: 'noSensors',
    displayName: 'edge-vps',
    address: '203.0.113.24:8890',
    version: 'v0.19.4',
    supportsTcp: true,
    supportsUdp: true,
    period: '1h',
    temperatureUnit: 'celsius',
    onSelectPeriod: fn(),
  }}
  argTypes={workspaceArgTypes}
  template={workspace}
/>

<Story
  name="Workspace / Offline Agent"
  args={{
    profile: 'offline',
    displayName: 'backup-pi',
    address: '10.0.1.71:8890',
    version: 'v0.18.2',
    period: '1h',
    temperatureUnit: 'celsius',
    onSelectPeriod: fn(),
  }}
  argTypes={workspaceArgTypes}
  template={workspace}
/>

<Story
  name="Workspace / Loading"
  args={{
    profile: 'loading',
    displayName: 'GoDoxy Main',
    address: 'localhost',
    period: '1h',
    temperatureUnit: 'celsius',
    onSelectPeriod: fn(),
  }}
  argTypes={workspaceArgTypes}
  template={workspace}
/>

<!-- ServersSidebarView: server list states and layouts -->

{#snippet sidebar(args: SidebarViewProps)}
  <div
    class={args.wide === false
      ? 'w-[390px] overflow-hidden rounded-lg border bg-card'
      : 'h-[640px] w-[300px] overflow-hidden rounded-lg border bg-card'}
  >
    <ServersSidebarView {...args} />
  </div>
{/snippet}

<Story
  name="Sidebar / Fleet"
  args={{ items: fleet, selectedAgent: 'nas-01', temperatureUnit: 'celsius', wide: true, ...sidebarHandlers }}
  argTypes={sidebarArgTypes}
  template={sidebar}
/>

<Story
  name="Sidebar / Fahrenheit"
  args={{ items: fleet, selectedAgent: null, temperatureUnit: 'fahrenheit', wide: true, ...sidebarHandlers }}
  argTypes={sidebarArgTypes}
  template={sidebar}
/>

<Story
  name="Sidebar / Offline and Waiting Agents"
  args={{ items: fleetWithOffline, selectedAgent: 'backup-pi', temperatureUnit: 'celsius', wide: true, ...sidebarHandlers }}
  argTypes={sidebarArgTypes}
  template={sidebar}
/>

<Story
  name="Sidebar / Many Agents"
  args={{ items: largeFleet, selectedAgent: 'storage-04', temperatureUnit: 'celsius', wide: true, ...sidebarHandlers }}
  argTypes={sidebarArgTypes}
  template={sidebar}
/>

<Story
  name="Sidebar / Loading"
  args={{ items: [mainItem(null)], loading: true, temperatureUnit: 'celsius', wide: true, ...sidebarHandlers }}
  argTypes={sidebarArgTypes}
  template={sidebar}
/>

<Story
  name="Sidebar / Agents Load Error"
  args={{ items: [mainItem()], selectedAgent: null, temperatureUnit: 'celsius', wide: true, ...sidebarHandlers }}
  argTypes={sidebarArgTypes}
>
  {#snippet template(args)}
    <div class="space-y-2">
      <div class="h-[640px] w-[300px] overflow-hidden rounded-lg border bg-card">
        <ServersSidebarView {...args} />
      </div>
      <p class="max-w-[300px] text-xs text-muted-foreground">
        When the agent list request fails, the sidebar lists only the main server and shows no error.
      </p>
    </div>
  {/snippet}
</Story>

<Story
  name="Sidebar / Narrow Collapsed"
  args={{ items: fleet, selectedAgent: 'gpu-worker', temperatureUnit: 'celsius', wide: false, listOpen: false, ...sidebarHandlers }}
  argTypes={sidebarArgTypes}
  template={sidebar}
/>

<Story
  name="Sidebar / Narrow Expanded"
  args={{ items: fleet, selectedAgent: 'gpu-worker', temperatureUnit: 'celsius', wide: false, listOpen: true, ...sidebarHandlers }}
  argTypes={sidebarArgTypes}
  template={sidebar}
/>

<!-- AddAgentDialogView: each step of the add-agent flow, open in its own frame -->

{#snippet dialog(args: DialogViewProps)}
  <div class="min-h-[720px]">
    <AddAgentDialogView {...args} />
  </div>
{/snippet}

<Story
  name="Add Agent / Empty Form"
  args={{ open: true, agentType: 'docker', ...dialogHandlers }}
  argTypes={dialogArgTypes}
  parameters={{ docs: { story: { inline: false, iframeHeight: 760 } } }}
  template={dialog}
/>

<Story
  name="Add Agent / Missing Fields"
  args={{
    open: true,
    agentType: 'docker',
    name: 'nas-01',
    error: 'Agent name and host are required.',
    ...dialogHandlers,
  }}
  argTypes={dialogArgTypes}
  parameters={{ docs: { story: { inline: false, iframeHeight: 760 } } }}
  template={dialog}
/>

<Story
  name="Add Agent / Creating"
  args={{ open: true, agentType: 'docker', ...filledForm, creating: true, ...dialogHandlers }}
  argTypes={dialogArgTypes}
  parameters={{ docs: { story: { inline: false, iframeHeight: 760 } } }}
  template={dialog}
/>

<Story
  name="Add Agent / Compose Ready to Verify"
  args={{
    open: true,
    agentType: 'docker',
    ...filledForm,
    generated: composePreview,
    copied: true,
    ...dialogHandlers,
  }}
  argTypes={dialogArgTypes}
  parameters={{ docs: { story: { inline: false, iframeHeight: 760 } } }}
  template={dialog}
/>

<Story
  name="Add Agent / System Install Command"
  args={{
    open: true,
    agentType: 'system',
    name: 'backup-pi',
    host: '10.0.1.71',
    port: '8890',
    containerRuntime: 'docker',
    explicitOnly: true,
    generated: installPreview,
    ...dialogHandlers,
  }}
  argTypes={dialogArgTypes}
  parameters={{ docs: { story: { inline: false, iframeHeight: 760 } } }}
  template={dialog}
/>

<Story
  name="Add Agent / Verifying"
  args={{
    open: true,
    agentType: 'docker',
    ...filledForm,
    generated: composePreview,
    verifying: true,
    ...dialogHandlers,
  }}
  argTypes={dialogArgTypes}
  parameters={{ docs: { story: { inline: false, iframeHeight: 760 } } }}
  template={dialog}
/>

<Story
  name="Add Agent / Verify Failed"
  args={{
    open: true,
    agentType: 'docker',
    ...filledForm,
    containerRuntime: 'podman',
    nightly: true,
    generated: composePreview,
    error: verifyFailedError,
    ...dialogHandlers,
  }}
  argTypes={dialogArgTypes}
  parameters={{ docs: { story: { inline: false, iframeHeight: 760 } } }}
  template={dialog}
/>
