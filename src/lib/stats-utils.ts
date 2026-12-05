import type {
  ContainerStatsResponse,
  DiskUsageStat,
  SensorsTemperatureStat,
  SystemInfoAggregate,
} from './api'

export interface ComputedDockerStats {
  cpuPercent: number
  memoryUsage: number
  memoryLimit: number
  memoryPercent: number
  networkRx: number
  networkTx: number
  blockRead: number
  blockWrite: number
}

export function calculateDockerStats(stats: ContainerStatsResponse): ComputedDockerStats {
  const cpuTotal = stats.cpu_stats?.cpu_usage?.total_usage ?? 0
  const preCpuTotal = stats.precpu_stats?.cpu_usage?.total_usage ?? 0
  const cpuDelta = cpuTotal - preCpuTotal

  const systemCpu = stats.cpu_stats?.system_cpu_usage ?? 0
  const preSystemCpu = stats.precpu_stats?.system_cpu_usage ?? 0
  const systemDelta = systemCpu - preSystemCpu

  const onlineCpus =
    stats.cpu_stats?.online_cpus ?? stats.cpu_stats?.cpu_usage?.percpu_usage?.length ?? 0

  const cpuPercent =
    systemDelta > 0 && cpuDelta > 0 && onlineCpus > 0
      ? (cpuDelta / systemDelta) * onlineCpus * 100
      : 0

  const memoryUsage = stats.memory_stats?.usage ?? 0
  const memoryLimit = stats.memory_stats?.limit ?? 0
  const memoryPercent = memoryLimit > 0 ? (memoryUsage / memoryLimit) * 100 : 0

  let networkRx = 0
  let networkTx = 0
  if (stats.networks) {
    for (const net of Object.values(stats.networks)) {
      networkRx += net.rx_bytes ?? 0
      networkTx += net.tx_bytes ?? 0
    }
  }

  let blockRead = 0
  let blockWrite = 0
  for (const entry of stats.blkio_stats?.io_service_bytes_recursive ?? []) {
    const op = entry.op?.toLowerCase()
    if (op === 'read') blockRead += entry.value ?? 0
    if (op === 'write') blockWrite += entry.value ?? 0
  }

  return {
    cpuPercent,
    memoryUsage,
    memoryLimit,
    memoryPercent,
    networkRx,
    networkTx,
    blockRead,
    blockWrite,
  }
}

export type ProxmoxLxcStatus = 'running' | 'stopped' | 'suspended' | (string & {})

export interface ParsedProxmoxLxcStats {
  status: ProxmoxLxcStatus
  cpuPercent: string
  memUsageLimit: string
  memPercent: string
  netIO: string
  blockIO: string
}

export function parseProxmoxLxcStats(line: string): ParsedProxmoxLxcStats | null {
  const trimmed = line.trim()
  if (!trimmed) return null
  const parts = trimmed.split('|').map((part) => part.trim())
  if (parts.length < 6) return null
  return {
    status: parts[0]!.toLowerCase(),
    cpuPercent: parts[1]!,
    memUsageLimit: parts[2]!,
    memPercent: parts[3]!,
    netIO: parts[4]!,
    blockIO: parts[5]!,
  }
}

export interface DiskSelectionEntry {
  path: string
  stat: DiskUsageStat
}

export interface DiskSelectionResult {
  sortedDisks: DiskSelectionEntry[]
  rootDisk: DiskSelectionEntry | null
  secondaryOptions: string[]
  selectedSecondDrive: string
}

function getPathDepth(path: string): number {
  if (path === '/') return 0
  return path.split('/').filter(Boolean).length
}

export function selectDisks(
  disks: Record<string, DiskUsageStat> | null | undefined,
  savedSecondDrive = ''
): DiskSelectionResult {
  if (!disks) {
    return {
      sortedDisks: [],
      rootDisk: null,
      secondaryOptions: [],
      selectedSecondDrive: '',
    }
  }

  const sortedDisks: DiskSelectionEntry[] = Object.entries(disks)
    .map(([key, stat]) => ({ path: stat.path || key, stat }))
    .toSorted((a, b) => {
      if (b.stat.total !== a.stat.total) return b.stat.total - a.stat.total
      const depthDiff = getPathDepth(a.path) - getPathDepth(b.path)
      if (depthDiff !== 0) return depthDiff
      return a.path.localeCompare(b.path)
    })

  const rootDisk = sortedDisks.find((d) => d.path === '/') ?? sortedDisks[0] ?? null
  const secondaryOptions = sortedDisks.filter((d) => d.path !== '/').map((d) => d.path)
  const selectedSecondDrive = secondaryOptions.includes(savedSecondDrive) ? savedSecondDrive : ''

  return {
    sortedDisks,
    rootDisk,
    secondaryOptions,
    selectedSecondDrive,
  }
}

const CPU_SENSOR_PRIORITY = [
  'coretemp_package_id_0',
  'coretemp_package_id_1',
  'coretemp_physical_id_0',
  'coretemp_physical_id_1',
  'cpu_thermal',
] as const

const DISK_SENSOR_NAME = 'nvme_composite'

export type TemperatureSeverity = 'normal' | 'warning' | 'critical'

export function normalizeSensors(
  sensors:
    | SensorsTemperatureStat[]
    | Record<string, SensorsTemperatureStat>
    | null
    | undefined
): SensorsTemperatureStat[] {
  if (!sensors) return []
  const list = Array.isArray(sensors) ? sensors : Object.values(sensors)
  return list.filter(
    (s): s is SensorsTemperatureStat =>
      typeof s === 'object' && s !== null && typeof s.temperature === 'number' && Number.isFinite(s.temperature)
  )
}

export function detectCpuSensor(
  sensors:
    | SensorsTemperatureStat[]
    | Record<string, SensorsTemperatureStat>
    | null
    | undefined
): SensorsTemperatureStat | null {
  const list = normalizeSensors(sensors)
  for (const name of CPU_SENSOR_PRIORITY) {
    const match = list.find((s) => s.name === name)
    if (match) return match
  }
  return null
}

export function detectDiskSensor(
  sensors:
    | SensorsTemperatureStat[]
    | Record<string, SensorsTemperatureStat>
    | null
    | undefined
): SensorsTemperatureStat | null {
  const list = normalizeSensors(sensors)
  return list.find((s) => s.name === DISK_SENSOR_NAME) ?? null
}

export function getTemperatureSeverity(sensor: SensorsTemperatureStat): TemperatureSeverity {
  if (Number.isFinite(sensor.critical) && sensor.critical > 0 && sensor.temperature >= sensor.critical) {
    return 'critical'
  }
  if (Number.isFinite(sensor.high) && sensor.high > 0 && sensor.temperature >= sensor.high) {
    return 'warning'
  }
  return 'normal'
}

export interface ExtractedSensorReading {
  sensor: SensorsTemperatureStat
  severity: TemperatureSeverity
}

export interface ExtractedSensors {
  cpu: ExtractedSensorReading | null
  disk: ExtractedSensorReading | null
}

export function extractSensors(
  sensors:
    | SensorsTemperatureStat[]
    | Record<string, SensorsTemperatureStat>
    | null
    | undefined
): ExtractedSensors {
  const cpu = detectCpuSensor(sensors)
  const disk = detectDiskSensor(sensors)
  return {
    cpu: cpu ? { sensor: cpu, severity: getTemperatureSeverity(cpu) } : null,
    disk: disk ? { sensor: disk, severity: getTemperatureSeverity(disk) } : null,
  }
}

export function unwrapSystemInfoAggregate(payload: unknown): SystemInfoAggregate {
  if (!payload || typeof payload !== 'object') {
    return { data: [], total: 0 }
  }
  const obj = payload as { data?: unknown; total?: unknown }
  const total = typeof obj.total === 'number' ? obj.total : 0

  if (Array.isArray(obj.data)) {
    return { data: obj.data as Record<string, unknown>[], total }
  }

  if (obj.data && typeof obj.data === 'object' && 'Entries' in obj.data) {
    const entries = (obj.data as { Entries?: unknown }).Entries
    if (Array.isArray(entries)) {
      return { data: entries as Record<string, unknown>[], total }
    }
  }

  return { data: [], total }
}
