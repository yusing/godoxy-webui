export type ContainerControlTarget =
  | { kind: 'docker'; containerId: string }
  | { kind: 'proxmox'; node: string; vmid: number }

export interface ControllableRouteLike {
  container?: { container_id?: string | null; state?: string | null } | null
  proxmox?: { node?: string | null; vmid?: number | null } | null
}

export interface ContainerActionAvailability {
  canStart: boolean
  canStop: boolean
  canRestart: boolean
}

export function resolveContainerControlTarget(
  route?: ControllableRouteLike | null
): ContainerControlTarget | null {
  if (!route) return null

  const containerId = route.container?.container_id?.trim()
  if (containerId) {
    return { kind: 'docker', containerId }
  }

  const node = route.proxmox?.node?.trim()
  const vmid = route.proxmox?.vmid
  if (node && typeof vmid === 'number' && vmid > 0) {
    return { kind: 'proxmox', node, vmid }
  }

  return null
}

export function getProxmoxActionAvailability(
  status?: string | null
): ContainerActionAvailability {
  const normalized = status?.trim().toLowerCase()
  if (!normalized) {
    return {
      canStart: false,
      canStop: false,
      canRestart: false,
    }
  }
  const isRunning = normalized === 'running'
  return {
    canStart: !isRunning,
    canStop: isRunning,
    canRestart: isRunning,
  }
}

export function getDockerActionAvailability(
  state?: string | null
): ContainerActionAvailability {
  const isRunning = state?.toLowerCase() === 'running'
  return {
    canStart: !isRunning,
    canStop: isRunning,
    canRestart: isRunning,
  }
}

export function getDockerHealthActionAvailability(
  status?: string | null
): ContainerActionAvailability {
  const normalized = status?.trim().toLowerCase() ?? 'unknown'
  return {
    canStart: normalized !== 'healthy',
    canStop: normalized !== 'napping',
    canRestart: normalized !== 'napping',
  }
}
