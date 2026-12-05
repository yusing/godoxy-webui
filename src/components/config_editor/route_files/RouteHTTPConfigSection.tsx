import type { FormState, FormStore } from 'juststore'
import { StoreCheckboxField } from '@/components/store/Checkbox'
import { StoreFormInputField } from '@/components/store/Input'
import { StoreFormSelectField } from '@/components/store/Select'
import { FieldGroup } from '@/components/ui/field'
import { useTranslation } from '@/i18n'
import type { Routes } from '@/types/godoxy'
import { LOAD_BALANCE_MODES, type LoadBalanceMode } from '@/types/godoxy/providers/loadbalance'

type RouteHTTPConfigSectionProps = {
  form: FormStore<Routes.ReverseProxyRoute>
}

export function RouteHTTPConfigSection({ form }: RouteHTTPConfigSectionProps) {
  const { t } = useTranslation()
  return (
    <FieldGroup className="gap-4">
      <StoreFormInputField
        state={form.response_header_timeout}
        title={t('config.routeFiles.fields.responseHeaderTimeout')}
        placeholder="60s"
        description={t('config.routeFiles.fields.durationFormatDesc')}
      />

      <StoreFormInputField
        state={form.max_conns_per_host}
        title={t('config.routeFiles.fields.maxConnsPerHost')}
        description={t('config.routeFiles.fields.maxConnsPerHostDesc')}
      />

      <StoreCheckboxField
        state={form.disable_compression}
        title={t('config.routeFiles.fields.disableCompression')}
      />

      <StoreFormSelectField
        state={form.load_balance.mode as FormState<LoadBalanceMode>}
        title={t('config.routeFiles.fields.loadBalanceMode')}
        defaultValue="round_robin"
        placeholder="Round Robin"
        options={LOAD_BALANCE_MODES.map(mode => ({
          value: mode,
          label: mode.replaceAll('_', ' ').replace(/\b\w/g, l => l.toUpperCase()),
        }))}
      />
      <StoreFormInputField
        state={form.load_balance.link}
        title={t('config.routeFiles.fields.routeGroup')}
        description={t('config.routeFiles.fields.routeGroupDesc')}
      />
    </FieldGroup>
  )
}
