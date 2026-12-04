import { type TranslateParams, useI18n } from '@/components/i18n'
import { getOwnValue } from '@/lib/utils'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import type { Container, ContainerImage, ProxmoxNodeConfig } from '@/lib/api'
import { store } from '../store'

function formatContainerName(
  container: Container | null | undefined,
  proxmox: ProxmoxNodeConfig | null | undefined,
  t: (key: string, params?: TranslateParams) => string
): React.ReactNode {
  if (container) {
    return container.container_name
  }
  if (proxmox) {
    if (proxmox.vmid) {
      return (
        <>
          <span className="md:whitespace-nowrap">
            {proxmox.vmname} ({proxmox.vmid})
          </span>
          <span className="md:whitespace-nowrap">
            {t('i18n_routes.from_node', { node: proxmox.node })}
          </span>
        </>
      )
    } else {
      return t('i18n_routes.node_name', { node: proxmox.node })
    }
  }
  return t('i18n_common.unknown')
}

export function getLogSourceBadgeText(
  container: Container | null | undefined,
  proxmox: ProxmoxNodeConfig | null | undefined,
  t: (key: string, params?: TranslateParams) => string
): string {
  if (container) {
    return formatContainerImage(container.image)
  }
  if (proxmox?.files?.length) {
    return proxmox.files.join(',')
  }
  if (proxmox?.services?.length) {
    return proxmox.services.join(',')
  }
  return t('i18n_routes.services_or_files_not_set')
}

export default function LogsHeader({ routeKey }: { routeKey: string }) {
  const { t } = useI18n()
  const container = store.useCompute(
    'routeDetails',
    data => getOwnValue(data, routeKey)?.container,
    [routeKey]
  )
  const proxmox = store.useCompute('routeDetails', data => getOwnValue(data, routeKey)?.proxmox, [
    routeKey,
  ])
  const proxmoxStatus = store.useCompute(
    'proxmoxStats',
    data => {
      const line = getOwnValue(data, routeKey)
      return line
        ? (line.slice(0, line.indexOf('|')) as 'stopped' | 'running' | 'suspended')
        : undefined
    },
    [routeKey]
  )

  if (!container && !proxmox) {
    return null
  }

  return (
    <div className="flex items-center justify-between gap-2 md:items-center md:gap-3">
      <Label className="flex flex-wrap md:flex-row md:items-center md:gap-1 md:whitespace-nowrap md:justify-start">
        {formatContainerName(container, proxmox, t)}
      </Label>
      <div className="flex shrink-0 items-center gap-2">
        <div
          className={`w-2 h-2 rounded-full bg-${containerStatusColors[container?.state ?? proxmoxStatus ?? 'stopped']}-400`}
        />
        <AutoScrollSwitch />
        <Label>{t('i18n_logs.auto_scroll')}</Label>
      </div>
    </div>
  )
}

function AutoScrollSwitch() {
  const [autoScroll, setAutoScroll] = store.logsAutoScroll.useState()

  return <Switch checked={autoScroll} onCheckedChange={value => setAutoScroll(value)} />
}

function formatContainerImage(image: ContainerImage) {
  if (image.tag) {
    return `${image.author}/${image.name}:${image.tag}`
  }
  return `${image.author}/${image.name}`
}

const containerStatusColors = {
  created: 'gray',
  running: 'green',
  paused: 'yellow', // idlewatcher
  suspended: 'yellow', // proxmox
  restarting: 'orange',
  removing: 'orange',
  exited: 'yellow', // idlewatcher
  stopped: 'red', // proxmox
  dead: 'red',
}
