import type { FormState, FormStore } from 'juststore'
import { useI18n } from '@/components/i18n'
import { StoreCheckboxField } from '@/components/store/Checkbox'
import { StoreFormInputField } from '@/components/store/Input'
import { StoreFormSelectField } from '@/components/store/Select'
import { FieldGroup } from '@/components/ui/field'
import type { Routes } from '@/types/godoxy'
import { LOAD_BALANCE_MODES, type LoadBalanceMode } from '@/types/godoxy/providers/loadbalance'

type RouteHTTPConfigSectionProps = {
  form: FormStore<Routes.ReverseProxyRoute>
}

export function RouteHTTPConfigSection({ form }: RouteHTTPConfigSectionProps) {
  const { t } = useI18n()

  return (
    <FieldGroup className="gap-4">
      <StoreFormInputField
        state={form.response_header_timeout}
        title={t('i18n_config.route_field_response_header_timeout')}
        placeholder="60s"
        description={t('i18n_config.route_field_duration_format')}
      />

      <StoreFormInputField
        state={form.max_conns_per_host}
        title={t('i18n_config.route_field_max_conns_per_host')}
        description={t('i18n_config.route_field_max_conns_per_host_description')}
      />

      <StoreCheckboxField
        state={form.disable_compression}
        title={t('i18n_config.route_field_disable_compression')}
      />

      <StoreFormSelectField
        state={form.load_balance.mode as FormState<LoadBalanceMode>}
        title={t('i18n_config.route_field_load_balance_mode')}
        defaultValue="round_robin"
        placeholder="Round Robin"
        options={LOAD_BALANCE_MODES.map(mode => ({
          value: mode,
          label: mode.replaceAll('_', ' ').replace(/\b\w/g, l => l.toUpperCase()),
        }))}
      />
      <StoreFormInputField
        state={form.load_balance.link}
        title={t('i18n_config.route_field_route_group')}
        description={t('i18n_config.route_field_route_group_description')}
      />
    </FieldGroup>
  )
}
