<script lang="ts">
  import { i18n } from '@/i18n/index.svelte'
  import type { RouteWithPublicURLs } from '@/lib/api'
  import { api, normalizeGoDoxyError } from '@/lib/api-client'
  import {
    getDockerActionAvailability,
    getProxmoxActionAvailability,
    resolveContainerControlTarget,
  } from '@/lib/container-control'
  import { toast } from '@/lib/ui'
  import ContainerControlsView, { type ContainerAction } from './ContainerControlsView.svelte'

  interface Props {
    route: RouteWithPublicURLs
    proxmoxStatus?: string | null
    dockerState?: string | null
    size?: 'xs' | 'sm'
  }

  let { route, proxmoxStatus = null, dockerState = null, size = 'sm' }: Props = $props()

  let busyAction = $state<ContainerAction | null>(null)

  const target = $derived(resolveContainerControlTarget(route))

  const availability = $derived.by(() => {
    if (!target) return { canStart: false, canStop: false, canRestart: false }
    if (target.kind === 'proxmox') {
      return getProxmoxActionAvailability(proxmoxStatus)
    }
    return getDockerActionAvailability(dockerState ?? route.container?.state)
  })

  async function execute(action: ContainerAction) {
    if (!target || busyAction) return
    busyAction = action
    try {
      let res: { data?: { message?: string } }
      if (target.kind === 'docker') {
        if (action === 'start') {
          res = await api.docker.start({ id: target.containerId })
        } else if (action === 'stop') {
          res = await api.docker.stop({ id: target.containerId })
        } else {
          res = await api.docker.restart({ id: target.containerId })
        }
      } else {
        if (action === 'start') {
          res = await api.proxmox.lxcStart(target.node, target.vmid)
        } else if (action === 'stop') {
          res = await api.proxmox.lxcStop(target.node, target.vmid)
        } else {
          res = await api.proxmox.lxcRestart(target.node, target.vmid)
        }
      }
      toast.success(res.data?.message || i18n.t(`home.actions.${action}Success`))
    } catch (err) {
      toast.error(
        normalizeGoDoxyError(err, i18n.t(`home.actions.${action}Failed`)).message
      )
    } finally {
      busyAction = null
    }
  }
</script>

{#if target}
  <ContainerControlsView
    {availability}
    {busyAction}
    {size}
    onAction={(action) => void execute(action)}
  />
{/if}
