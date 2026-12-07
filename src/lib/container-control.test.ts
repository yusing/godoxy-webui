import { describe, expect, test } from 'bun:test'
import {
  getDockerActionAvailability,
  getDockerHealthActionAvailability,
  getProxmoxActionAvailability,
  resolveContainerControlTarget,
} from './container-control'

describe('container-control', () => {
  test('resolves Docker vs Proxmox LXC targets and ignores node-level vmid=0', () => {
    expect(
      resolveContainerControlTarget({
        container: { container_id: 'cid-123' },
        proxmox: { node: 'pve', vmid: 101 },
      })
    ).toEqual({ kind: 'docker', containerId: 'cid-123' })

    expect(
      resolveContainerControlTarget({
        proxmox: { node: 'pve', vmid: 101 },
      })
    ).toEqual({ kind: 'proxmox', node: 'pve', vmid: 101 })

    expect(
      resolveContainerControlTarget({
        proxmox: { node: 'pve', vmid: 0 },
      })
    ).toBeNull()

    expect(resolveContainerControlTarget({})).toBeNull()
  })

  test('gates Proxmox actions strictly by running status', () => {
    expect(getProxmoxActionAvailability('running')).toEqual({
      canStart: false,
      canStop: true,
      canRestart: true,
    })
    expect(getProxmoxActionAvailability('stopped')).toEqual({
      canStart: true,
      canStop: false,
      canRestart: false,
    })
    expect(getProxmoxActionAvailability('suspended')).toEqual({
      canStart: true,
      canStop: false,
      canRestart: false,
    })
    expect(getProxmoxActionAvailability(null)).toEqual({
      canStart: false,
      canStop: false,
      canRestart: false,
    })
    expect(getProxmoxActionAvailability('')).toEqual({
      canStart: false,
      canStop: false,
      canRestart: false,
    })
    expect(getDockerActionAvailability('running').canStop).toBe(true)
    expect(getDockerHealthActionAvailability('healthy')).toEqual({
      canStart: false,
      canStop: true,
      canRestart: true,
    })
    expect(getDockerHealthActionAvailability('napping')).toEqual({
      canStart: true,
      canStop: false,
      canRestart: false,
    })
    expect(getDockerHealthActionAvailability('unhealthy')).toEqual({
      canStart: true,
      canStop: true,
      canRestart: true,
    })
  })
})
