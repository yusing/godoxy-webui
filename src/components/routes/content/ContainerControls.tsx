import { Loader2, Play, RotateCw, Square } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { store } from '@/components/routes/store'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useTranslation } from '@/i18n'
import {
  getContainerControlTarget,
  isProxmoxActionEnabled,
  runContainerAction,
} from '@/lib/container-control'
import { toastError } from '@/lib/toast'
import { cn, getOwnValue } from '@/lib/utils'

const containerActions = [
  {
    action: 'start',
    labelKey: 'common.start',
    Icon: Play,
    enableIfDocker: (running: boolean) => !running,
  },
  {
    action: 'stop',
    labelKey: 'common.stop',
    Icon: Square,
    enableIfDocker: (running: boolean) => running,
  },
  {
    action: 'restart',
    labelKey: 'common.restart',
    Icon: RotateCw,
    enableIfDocker: (running: boolean) => running,
  },
] as const

type ContainerAction = (typeof containerActions)[number]

function actionToneClass(action: ContainerAction['action']) {
  switch (action) {
    case 'start':
      return 'text-emerald-500 hover:bg-emerald-500/10'
    case 'stop':
      return 'text-rose-500 hover:bg-rose-500/10'
    default:
      return 'text-amber-500 hover:bg-amber-500/10'
  }
}

export default function ContainerControls({ routeKey }: { routeKey: string }) {
  const { t } = useTranslation()
  const [containerId, dockerRunning] = store.useCompute(
    'routeDetails',
    data => [
      getOwnValue(data, routeKey)?.container?.container_id,
      getOwnValue(data, routeKey)?.container?.running,
    ],
    [routeKey]
  )
  const proxmoxConfig = store.useCompute(
    'routeDetails',
    data => getOwnValue(data, routeKey)?.proxmox,
    [routeKey]
  )
  const proxmoxStatus = store.useCompute(
    'proxmoxStats',
    data => getOwnValue(data, routeKey)?.split('|')[0] ?? '',
    [routeKey]
  )
  const [isLoading, setIsLoading] = useState<string | null>(null)

  const control = getContainerControlTarget(containerId, proxmoxConfig)

  if (!control) {
    return null
  }

  const handleAction = async (action: ContainerAction) => {
    if (isLoading) return

    setIsLoading(action.action)
    try {
      const res = await runContainerAction(action.action, control)
      toast.success(res.data.message)
    } catch (error) {
      toastError(error as Error)
    } finally {
      setIsLoading(null)
    }
  }

  const isActionEnabled = (action: ContainerAction) => {
    if (isLoading !== null) return false

    if (control.type === 'docker') {
      return action.enableIfDocker(dockerRunning ?? false)
    }
    return isProxmoxActionEnabled(action.action, proxmoxStatus ?? '')
  }

  return (
    <div className="flex items-center gap-2">
      {containerActions.map(action => (
        <Button
          key={action.action}
          variant="ghost"
          size="icon-sm"
          disabled={!isActionEnabled(action)}
          onClick={() => handleAction(action)}
          className={cn(
            'border-0 bg-transparent p-0 shadow-none hover:bg-transparent disabled:opacity-80',
            actionToneClass(action.action),
            !isActionEnabled(action) && 'opacity-40'
          )}
        >
          <Tooltip>
            <TooltipTrigger
              render={() =>
                isLoading === action.action ? (
                  <Loader2 className="size-4 animate-spin text-inherit" />
                ) : (
                  <action.Icon className="size-4 text-inherit" />
                )
              }
            />
            <TooltipContent>{t(action.labelKey)}</TooltipContent>
          </Tooltip>
        </Button>
      ))}
    </div>
  )
}
