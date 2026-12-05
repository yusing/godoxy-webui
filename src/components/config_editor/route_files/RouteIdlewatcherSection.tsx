import type { FormStore } from 'juststore'
import { StoreFormCheckboxField } from '@/components/store/Checkbox'
import { StoreFormInputField, StoreInputField } from '@/components/store/Input'
import { StoreFormSelectField } from '@/components/store/Select'
import { FieldGroup } from '@/components/ui/field'
import { useTranslation } from '@/i18n'
import type { Routes } from '@/types/godoxy'
import { STOP_METHODS, STOP_SIGNALS } from '@/types/godoxy/providers/idlewatcher'
import { commaSeparatedToArray } from './utils'

type RouteIdlewatcherSectionProps = {
  form: FormStore<Routes.ReverseProxyRoute | Routes.StreamRoute>
}

export function RouteIdlewatcherSection({ form }: RouteIdlewatcherSectionProps) {
  const { t } = useTranslation()
  return (
    <FieldGroup className="gap-4">
      <div className="flex gap-2">
        <StoreFormInputField
          state={form.idlewatcher.idle_timeout}
          title={t('config.routeFiles.fields.idleTimeout')}
          placeholder="5m"
          description={t('config.routeFiles.fields.idleTimeoutDesc')}
        />
        <StoreFormInputField
          state={form.idlewatcher.wake_timeout}
          title={t('config.routeFiles.fields.wakeTimeout')}
          placeholder="30s"
          description={t('config.routeFiles.fields.wakeTimeoutDesc')}
        />
      </div>
      <div className="flex gap-2">
        <StoreFormInputField
          state={form.idlewatcher.stop_timeout}
          title={t('config.routeFiles.fields.stopTimeout')}
          placeholder="30s"
          description={t('config.routeFiles.fields.stopTimeoutDesc')}
        />
        <StoreFormSelectField
          state={form.idlewatcher.stop_method}
          title={t('config.routeFiles.fields.stopMethod')}
          defaultValue="stop"
          options={STOP_METHODS}
        />
        <StoreFormSelectField
          state={form.idlewatcher.stop_signal}
          title={t('config.routeFiles.fields.stopSignal')}
          defaultValue="SIGTERM"
          options={STOP_SIGNALS.filter(signal => signal.startsWith('SIG'))}
        />
      </div>
      <StoreFormInputField
        state={form.idlewatcher.start_endpoint}
        title={t('config.routeFiles.fields.startEndpoint')}
        placeholder="/wake"
        description={t('config.routeFiles.fields.startEndpointDesc')}
      />
      <StoreFormCheckboxField
        state={form.idlewatcher.no_loading_page}
        title={t('config.routeFiles.fields.noLoadingPage')}
        description={t('config.routeFiles.fields.noLoadingPageDesc')}
      />
      <StoreInputField
        state={form.idlewatcher.depends_on.derived({
          from: v => v?.join(','),
          to: commaSeparatedToArray,
        })}
        title={t('config.routeFiles.fields.dependsOn')}
        placeholder="route1,route2"
        description={t('config.routeFiles.fields.dependsOnDesc')}
      />
    </FieldGroup>
  )
}
