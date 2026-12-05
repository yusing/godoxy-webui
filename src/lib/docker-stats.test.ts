import { describe, expect, test } from 'bun:test'
import type { ContainerStatsResponse } from './api'
import { calculateDockerStats } from './stats-utils'

describe('docker stats math', () => {
  test('calculates CPU, memory, network, and blkio metrics accurately', () => {
    const payload = {
      id: 'abc',
      name: '/web',
      read: '',
      preread: '',
      num_procs: 0,
      pids_stats: { current: 5, limit: 100 },
      storage_stats: {
        read_count_normalized: 0,
        read_size_bytes: 0,
        write_count_normalized: 0,
        write_size_bytes: 0,
      },
      cpu_stats: {
        cpu_usage: {
          total_usage: 500_000_000,
          percpu_usage: [250_000_000, 250_000_000],
          usage_in_kernelmode: 0,
          usage_in_usermode: 0,
        },
        system_cpu_usage: 4_000_000_000,
        online_cpus: 4,
        throttling_data: { periods: 0, throttled_periods: 0, throttled_time: 0 },
      },
      precpu_stats: {
        cpu_usage: {
          total_usage: 250_000_000,
          percpu_usage: [125_000_000, 125_000_000],
          usage_in_kernelmode: 0,
          usage_in_usermode: 0,
        },
        system_cpu_usage: 2_000_000_000,
        online_cpus: 4,
        throttling_data: { periods: 0, throttled_periods: 0, throttled_time: 0 },
      },
      memory_stats: {
        usage: 256 * 1024 * 1024,
        limit: 1024 * 1024 * 1024,
        max_usage: 0,
        failcnt: 0,
        commitbytes: 0,
        commitpeakbytes: 0,
        privateworkingset: 0,
        stats: {},
      },
      networks: {
        eth0: {
          endpoint_id: '',
          instance_id: '',
          rx_bytes: 1000,
          rx_dropped: 0,
          rx_errors: 0,
          rx_packets: 0,
          tx_bytes: 500,
          tx_dropped: 0,
          tx_errors: 0,
          tx_packets: 0,
        },
        eth1: {
          endpoint_id: '',
          instance_id: '',
          rx_bytes: 250,
          rx_dropped: 0,
          rx_errors: 0,
          rx_packets: 0,
          tx_bytes: 750,
          tx_dropped: 0,
          tx_errors: 0,
          tx_packets: 0,
        },
      },
      blkio_stats: {
        io_merged_recursive: [],
        io_queue_recursive: [],
        io_service_time_recursive: [],
        io_serviced_recursive: [],
        io_time_recursive: [],
        io_wait_time_recursive: [],
        sectors_recursive: [],
        io_service_bytes_recursive: [
          { major: 8, minor: 0, op: 'Read', value: 4096 },
          { major: 8, minor: 0, op: 'write', value: 8192 },
          { major: 8, minor: 0, op: 'Total', value: 12288 },
        ],
      },
    } as unknown as ContainerStatsResponse

    const res = calculateDockerStats(payload)
    // cpuDelta=250M, systemDelta=2000M, onlineCpus=4 => (250/2000)*4*100 = 50%
    expect(res.cpuPercent).toBeCloseTo(50, 5)
    expect(res.memoryPercent).toBeCloseTo(25, 5)
    expect(res.networkRx).toBe(1250)
    expect(res.networkTx).toBe(1250)
    expect(res.blockRead).toBe(4096)
    expect(res.blockWrite).toBe(8192)
  })
})
