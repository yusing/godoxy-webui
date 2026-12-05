import { type FormStore } from 'juststore'
import { StoreFormSelectField } from '@/components/store/Select'
import { FieldGroup } from '@/components/ui/field'
import { useTranslation } from '@/i18n'
import type { Routes } from '@/types/godoxy'
import { configStore } from '../store'

type RouteInboundMTLSSectionProps = {
  form: FormStore<Routes.ReverseProxyRoute | Routes.FileServerRoute>
}

export function RouteInboundMTLSSection({ form }: RouteInboundMTLSSectionProps) {
  const { t } = useTranslation()
  const profileNames = configStore.configObject.inbound_mtls_profiles.keys.use()

  return (
    <FieldGroup className="gap-4">
      <StoreFormSelectField
        state={form.inbound_mtls_profile}
        title={t('config.routeFiles.fields.inboundMtlsProfile')}
        placeholder={
          profileNames.length > 0
            ? t('config.entrypoint.selectTrustProfile')
            : t('config.entrypoint.noMtlsProfiles')
        }
        description={t('config.routeFiles.fields.inboundMtlsProfileDesc')}
        options={profileNames.length ? [undefined, ...profileNames] : []} // add undefined to allow clearing the selection
        className="w-full"
        capitalizeSelectItems={false}
      />
    </FieldGroup>
  )
}
