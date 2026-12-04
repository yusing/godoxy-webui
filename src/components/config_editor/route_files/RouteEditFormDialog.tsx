import { CircleCheck } from 'lucide-react'
import type { Atom } from 'juststore'
import { createAtom, Render } from 'juststore'
import { useEffect, useId, useRef } from 'react'
import { stringify as stringifyYAML } from 'yaml'
import { type GoDoxyError, GoDoxyErrorAlert } from '@/components/GoDoxyError'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { DialogContent } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import YAMLEditor from '@/components/YAMLEditor'
import { useWebSocketApi } from '@/hooks/websocket'
import { useTranslation } from '@/i18n'
import { cn } from '@/lib/utils'
import type { Routes } from '@/types/godoxy'
import type { RouteEditFormProps } from './RouteEditForm'
import RouteEditForm from './RouteEditForm'

export default function RouteEditFormDialogContent({
  className,
  onUpdate,
  ...props
}: Omit<RouteEditFormProps, 'dialog'>) {
  'use memo'
  const { t } = useTranslation()

  const sendRouteRef = useRef<((yaml: Routes.Route) => void) | null>(null)
  const routeAtom = createAtom<Routes.Route>(
    `route-edit-form-dialog-content-${useId()}`,
    props.route
  )
  const errorAtom = createAtom<GoDoxyError | undefined>(
    `route-edit-form-dialog-content-error-${useId()}`,
    undefined
  )

  return (
    <DialogContent
      className={cn(
        'min-w-[90vw]',
        'lg:grid lg:grid-cols-[1fr_1px_500px] items-center gap-2',
        className
      )}
      showCloseButton={false}
      initialFocus={false}
    >
      <RouteEditForm
        className="pr-2 h-[calc(90vh-2rem)] overflow-y-auto"
        dialog
        onUpdate={route => {
          routeAtom.set(route)
          sendRouteRef.current?.(route)
          if (onUpdate) {
            onUpdate(route)
          }
        }}
        {...props}
      />
      <Separator orientation="vertical" className="hidden lg:block" />
      <div className="hidden lg:flex lg:flex-col lg:h-[calc(100vh-4rem)] lg:gap-2">
        <Label className="pl-2 text-sm">{t('config.routeFiles.readonlyPreview')}</Label>
        <Render state={routeAtom}>
          {value => (
            <YAMLEditor
              readOnly
              value={stringifyYAML({ ...value, rules: undefined })}
              className="flex-1"
            />
          )}
        </Render>
        <RouteErrorAlert errAtom={errorAtom} />
      </div>
      <RouteValidationProvider sendRouteRef={sendRouteRef} errorAtom={errorAtom} />
    </DialogContent>
  )
}

function RouteErrorAlert({ errAtom }: { errAtom: Atom<GoDoxyError | undefined> }) {
  const { t } = useTranslation()
  const err = errAtom.use()
  if (!err)
    return (
      <Alert variant="success">
        <CircleCheck />
        <AlertTitle>{t('config.validation.validTitle')}</AlertTitle>
        <AlertDescription>{t('config.validation.validDesc')}</AlertDescription>
      </Alert>
    )
  return <GoDoxyErrorAlert title={t('config.validation.errorTitle')} err={err} />
}

function RouteValidationProvider({
  sendRouteRef,
  errorAtom,
}: {
  sendRouteRef: React.RefObject<((yaml: Routes.Route) => void) | null>
  errorAtom: Atom<GoDoxyError | undefined>
}) {
  const { sendMessage } = useWebSocketApi({
    endpoint: '/route/validate',
    deduplicate: false,
    onMessage: data => {
      if (data && typeof data === 'object' && 'error' in data) {
        errorAtom.set(data.error as GoDoxyError)
      } else {
        errorAtom.reset()
      }
    },
  })

  useEffect(() => {
    sendRouteRef.current = (yaml: Routes.Route) => {
      sendMessage(stringifyYAML(yaml))
    }
  }, [sendRouteRef, sendMessage])

  return null
}
