<script lang="ts">
  import { untrack } from 'svelte'
  import type { RouteWithPublicURLs } from '@/lib/api'
  import { wsManager, type WSQueryParams } from '@/lib/ws-manager.svelte'
  import RouteLogsCardView, { type LogStreamStatus } from './RouteLogsCardView.svelte'

  interface Props {
    route: RouteWithPublicURLs
  }

  let { route }: Props = $props()

  let view = $state<ReturnType<typeof RouteLogsCardView> | null>(null)
  let status = $state<LogStreamStatus>('connecting')

  const dockerId = $derived(route.container?.container_id?.trim() || '')
  const proxmoxNode = $derived(route.proxmox?.node?.trim() || '')
  const proxmoxVmid = $derived(route.proxmox?.vmid ?? 0)
  const proxmoxFilesKey = $derived(
    Array.isArray(route.proxmox?.files) ? route.proxmox.files.filter(Boolean).join('\0') : ''
  )
  const proxmoxServicesKey = $derived(
    Array.isArray(route.proxmox?.services) ? route.proxmox.services.filter(Boolean).join('\0') : ''
  )

  const streamKey = $derived.by<string | null>(() => {
    if (dockerId) return `docker:${dockerId}`
    if (proxmoxNode) {
      if (proxmoxFilesKey) return `pve-tail:${proxmoxNode}:${proxmoxVmid}:${proxmoxFilesKey}`
      return `pve-journal:${proxmoxNode}:${proxmoxVmid}:${proxmoxServicesKey}`
    }
    return null
  })

  const streamHeader = $derived.by(() => {
    if (dockerId) {
      const image = route.container?.image
      const imgLabel = image
        ? [image.author, image.name].filter(Boolean).join('/') + (image.tag ? ':' + image.tag : '')
        : 'docker'
      return {
        title: route.container?.container_name || route.alias,
        sourceBadge: imgLabel,
      }
    }
    if (proxmoxNode) {
      const hasVmid = typeof proxmoxVmid === 'number' && proxmoxVmid > 0
      const title = hasVmid
        ? `${route.proxmox?.vmname || 'LXC'} (${proxmoxVmid}) · ${proxmoxNode}`
        : proxmoxNode
      const files = proxmoxFilesKey ? proxmoxFilesKey.split('\0') : []
      if (files.length > 0) {
        return { title, sourceBadge: files.join(', ') }
      }
      const services = proxmoxServicesKey ? proxmoxServicesKey.split('\0') : []
      return {
        title,
        sourceBadge: services.length > 0 ? services.join(', ') : 'journalctl',
      }
    }
    return null
  })

  function buildStreamRequest(): { endpoint: string; query: WSQueryParams } | null {
    if (dockerId) {
      return {
        endpoint: `/docker/logs/${encodeURIComponent(dockerId)}`,
        query: { limit: 100 },
      }
    }
    if (proxmoxNode) {
      const hasVmid = typeof proxmoxVmid === 'number' && proxmoxVmid > 0
      const files = proxmoxFilesKey ? proxmoxFilesKey.split('\0') : []
      if (files.length > 0) {
        return {
          endpoint: '/proxmox/tail',
          query: {
            node: proxmoxNode,
            ...(hasVmid ? { vmid: proxmoxVmid } : {}),
            file: files,
            limit: 100,
          },
        }
      }
      const services = proxmoxServicesKey ? proxmoxServicesKey.split('\0') : []
      return {
        endpoint: '/proxmox/journalctl',
        query: {
          node: proxmoxNode,
          ...(hasVmid ? { vmid: proxmoxVmid } : {}),
          ...(services.length > 0 ? { service: services } : {}),
          limit: 100,
        },
      }
    }
    return null
  }

  $effect(() => {
    const key = streamKey
    if (!key) return

    const req = untrack(() => buildStreamRequest())
    if (!req) return

    status = 'connecting'
    untrack(() => view?.clear())

    const sub = wsManager.subscribe<string>({
      endpoint: req.endpoint,
      query: req.query,
      format: 'text',
      deduplicate: false,
      onOpen: () => {
        status = 'connected'
      },
      onError: () => {
        status = 'offline'
      },
      onClose: (event) => {
        if (!event.wasClean) {
          status = 'offline'
        } else if (status === 'connected') {
          status = 'connecting'
        }
      },
      onMessage: (raw) => {
        status = 'connected'
        const lines = raw.split('\n')
        if (lines.at(-1) === '') lines.pop()
        view?.write(lines)
      },
    })

    return () => {
      sub.unsubscribe()
      status = 'connecting'
    }
  })
</script>

{#if streamHeader}
  <RouteLogsCardView
    bind:this={view}
    title={streamHeader.title}
    sourceBadge={streamHeader.sourceBadge}
    {status}
  />
{/if}
