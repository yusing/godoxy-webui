<script lang="ts">
  import { Loader2, Play, RotateCw, Square } from '@lucide/svelte'
  import { i18n } from '@/i18n/index.svelte'
  import type { RouteWithPublicURLs } from '@/lib/api'
  import { api, normalizeGoDoxyError } from '@/lib/api-client'
  import {
    getDockerActionAvailability,
    getProxmoxActionAvailability,
    resolveContainerControlTarget,
  } from '@/lib/container-control'
  import { Button, toast } from '@/lib/ui'

  interface Props {
    route: RouteWithPublicURLs
    proxmoxStatus?: string | null
    dockerState?: string | null
    size?: 'xs' | 'sm'
  }

  let { route, proxmoxStatus = null, dockerState = null, size = 'sm' }: Props = $props()

  let busyAction = $state<'start' | 'stop' | 'restart' | null>(null)

  const target = $derived(resolveContainerControlTarget(route))

  const availability = $derived.by(() => {
    if (!target) return { canStart: false, canStop: false, canRestart: false }
    if (target.kind === 'proxmox') {
      return getProxmoxActionAvailability(proxmoxStatus)
    }
    return getDockerActionAvailability(dockerState ?? route.container?.state)
  })

  async function execute(action: 'start' | 'stop' | 'restart') {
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
  <div class="flex flex-wrap items-center gap-1.5">
    <Button
      variant="outline"
      {size}
      disabled={busyAction !== null || !availability.canStart}
      onclick={() => void execute('start')}
    >
      {#if busyAction === 'start'}
        <Loader2 class="h-3.5 w-3.5 animate-spin" />
      {:else}
        <Play class="h-3.5 w-3.5 text-tone-running" />
      {/if}
      <span>{i18n.t('home.actions.start')}</span>
    </Button>

    <Button
      variant="outline"
      {size}
      disabled={busyAction !== null || !availability.canStop}
      onclick={() => void execute('stop')}
    >
      {#if busyAction === 'stop'}
        <Loader2 class="h-3.5 w-3.5 animate-spin" />
      {:else}
        <Square class="h-3.5 w-3.5 text-tone-stopped" />
      {/if}
      <span>{i18n.t('home.actions.stop')}</span>
    </Button>

    <Button
      variant="outline"
      {size}
      disabled={busyAction !== null || !availability.canRestart}
      onclick={() => void execute('restart')}
    >
      {#if busyAction === 'restart'}
        <Loader2 class="h-3.5 w-3.5 animate-spin" />
      {:else}
        <RotateCw class="h-3.5 w-3.5 text-tone-starting" />
      {/if}
      <span>{i18n.t('home.actions.restart')}</span>
    </Button>
  </div>
{/if}

