import { type FormStore } from 'juststore'
import { useI18n } from '@/components/i18n'
import { StoreFormSelectField } from '@/components/store/Select'
import { FieldGroup } from '@/components/ui/field'
import type { Routes } from '@/types/godoxy'
import { configStore } from '../store'

type RouteInboundMTLSSectionProps = {
  form: FormStore<Routes.ReverseProxyRoute | Routes.FileServerRoute>
}

export function RouteInboundMTLSSection({ form }: RouteInboundMTLSSectionProps) {
  const { t } = useI18n()
  const profileNames = configStore.configObject.inbound_mtls_profiles.keys.use()

  return (
    <FieldGroup className="gap-4">
      <StoreFormSelectField
        state={form.inbound_mtls_profile}
        title={t('i18n_config.route_field_inbound_mtls_profile')}
        placeholder={
          profileNames.length > 0
            ? t('i18n_config.route_field_select_trust_profile')
            : t('i18n_config.route_field_no_mtls_profiles')
        }
        description={t('i18n_config.route_field_inbound_mtls_profile_description')}
        options={profileNames.length ? [undefined, ...profileNames] : []} // add undefined to allow clearing the selection
        className="w-full"
        capitalizeSelectItems={false}
      />
    </FieldGroup>
  )
}
