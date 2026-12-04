import type { FormStore } from 'juststore'
import { useI18n } from '@/components/i18n'
import { StoreFormCheckboxField } from '@/components/store/Checkbox'
import { StoreFormInputField, StoreInputField } from '@/components/store/Input'
import { StoreFormSelectField } from '@/components/store/Select'
import { FieldGroup } from '@/components/ui/field'
import type { Routes } from '@/types/godoxy'
import { STOP_METHODS, STOP_SIGNALS } from '@/types/godoxy/providers/idlewatcher'
import { commaSeparatedToArray } from './utils'

type RouteIdlewatcherSectionProps = {
  form: FormStore<Routes.ReverseProxyRoute | Routes.StreamRoute>
}

export function RouteIdlewatcherSection({ form }: RouteIdlewatcherSectionProps) {
  const { t } = useI18n()

  return (
    <FieldGroup className="gap-4">
      <div className="flex gap-2">
        <StoreFormInputField
          state={form.idlewatcher.idle_timeout}
          title={t('i18n_config.route_field_idle_timeout')}
          placeholder="5m"
          description={t('i18n_config.route_field_idle_timeout_description')}
        />
        <StoreFormInputField
          state={form.idlewatcher.wake_timeout}
          title={t('i18n_config.route_field_wake_timeout')}
          placeholder="30s"
          description={t('i18n_config.route_field_wake_timeout_description')}
        />
      </div>
      <div className="flex gap-2">
        <StoreFormInputField
          state={form.idlewatcher.stop_timeout}
          title={t('i18n_config.route_field_stop_timeout')}
          placeholder="30s"
          description={t('i18n_config.route_field_stop_timeout_description')}
        />
        <StoreFormSelectField
          state={form.idlewatcher.stop_method}
          title={t('i18n_config.route_field_stop_method')}
          defaultValue="stop"
          options={STOP_METHODS}
        />
        <StoreFormSelectField
          state={form.idlewatcher.stop_signal}
          title={t('i18n_config.route_field_stop_signal')}
          defaultValue="SIGTERM"
          options={STOP_SIGNALS.filter(signal => signal.startsWith('SIG'))}
        />
      </div>
      <StoreFormInputField
        state={form.idlewatcher.start_endpoint}
        title={t('i18n_config.route_field_start_endpoint')}
        placeholder="/wake"
        description={t('i18n_config.route_field_start_endpoint_description')}
      />
      <StoreFormCheckboxField
        state={form.idlewatcher.no_loading_page}
        title={t('i18n_config.route_field_no_loading_page')}
        description={t('i18n_config.route_field_no_loading_page_description')}
      />
      <StoreInputField
        state={form.idlewatcher.depends_on.derived({
          from: v => v?.join(','),
          to: commaSeparatedToArray,
        })}
        title={t('i18n_config.route_field_depends_on')}
        placeholder="route1,route2"
        description={t('i18n_config.route_field_depends_on_description')}
      />
    </FieldGroup>
  )
}
