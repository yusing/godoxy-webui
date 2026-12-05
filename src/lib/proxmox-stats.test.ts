import { describe, expect, test } from 'bun:test'
import {
  detectCpuSensor,
  detectDiskSensor,
  getTemperatureSeverity,
  parseProxmoxLxcStats,
  selectDisks,
  unwrapSystemInfoAggregate,
} from './stats-utils'

describe('proxmox & system stats utils', () => {
  test('parses pipe-delimited Proxmox LXC stats line', () => {
    expect(
      parseProxmoxLxcStats('running|1.25%|128 MiB / 2 GiB|6.25%|1.2 MB / 800 KB|4 MB / 2 MB')
    ).toEqual({
      status: 'running',
      cpuPercent: '1.25%',
      memUsageLimit: '128 MiB / 2 GiB',
      memPercent: '6.25%',
      netIO: '1.2 MB / 800 KB',
      blockIO: '4 MB / 2 MB',
    })
    expect(parseProxmoxLxcStats('bad-line')).toBeNull()
  })

  test('selects root disk and secondary drives sorted by total desc, depth asc, path asc', () => {
    const res = selectDisks(
      {
        '/mnt/data/archive': { path: '/mnt/data/archive', total: 500, used: 100, free: 400, fstype: 'ext4', used_percent: 20, inodesUsedPercent: 1 },
        '/data': { path: '/data', total: 500, used: 200, free: 300, fstype: 'ext4', used_percent: 40, inodesUsedPercent: 1 },
        '/': { path: '/', total: 100, used: 50, free: 50, fstype: 'ext4', used_percent: 50, inodesUsedPercent: 1 },
      },
      '/nonexistent'
    )

    expect(res.rootDisk?.path).toBe('/')
    expect(res.secondaryOptions).toEqual(['/data', '/mnt/data/archive'])
    expect(res.selectedSecondDrive).toBe('')

    const kept = selectDisks(
      {
        '/': { path: '/', total: 100, used: 50, free: 50, fstype: 'ext4', used_percent: 50, inodesUsedPercent: 1 },
        '/data': { path: '/data', total: 500, used: 200, free: 300, fstype: 'ext4', used_percent: 40, inodesUsedPercent: 1 },
      },
      '/data'
    )
    expect(kept.selectedSecondDrive).toBe('/data')
  })

  test('detects CPU/NVMe sensors from array or legacy map and computes severity thresholds', () => {
    const legacyMap = {
      a: { name: 'cpu_thermal', temperature: 82, high: 80, critical: 95 },
      b: { name: 'coretemp_package_id_0', temperature: 96, high: 80, critical: 95 },
      c: { name: 'nvme_composite', temperature: 45, high: 70, critical: 85 },
      d: { name: 'broken', temperature: Number.NaN, high: 70, critical: 85 },
    }

    const cpu = detectCpuSensor(legacyMap)
    const disk = detectDiskSensor(legacyMap)
    expect(cpu?.name).toBe('coretemp_package_id_0')
    expect(disk?.name).toBe('nvme_composite')
    expect(getTemperatureSeverity(cpu!)).toBe('critical')
    expect(getTemperatureSeverity(legacyMap.a)).toBe('warning')
    expect(getTemperatureSeverity(disk!)).toBe('normal')
  })

  test('unwraps v0.19 SystemInfoAggregate data.data.Entries compat payload', () => {
    const legacy = {
      total: 2,
      data: {
        Entries: [{ timestamp: 1, cpu_average: 10 }, { timestamp: 2, cpu_average: 20 }],
      },
    }
    expect(unwrapSystemInfoAggregate(legacy)).toEqual({
      total: 2,
      data: [{ timestamp: 1, cpu_average: 10 }, { timestamp: 2, cpu_average: 20 }],
    })
  })
})
