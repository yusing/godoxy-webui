import { Conditional, type FormStore } from 'juststore'
import { useI18n } from '@/components/i18n'
import { StoreFormCheckboxField } from '@/components/store/Checkbox'
import { StoreFormInputField } from '@/components/store/Input'
import { StoreFormMultiSelectField } from '@/components/store/MultiSelect'
import { FieldGroup } from '@/components/ui/field'
import type { Routes } from '@/types/godoxy'

type RouteSSLConfigSectionProps = {
  form: FormStore<Routes.ReverseProxyRoute>
}

const options = [
  {
    value: 'tlsv1.0',
    label: 'TLS 1.0',
  },
  {
    value: 'tlsv1.1',
    label: 'TLS 1.1',
  },
  {
    value: 'tlsv1.2',
    label: 'TLS 1.2',
  },
  {
    value: 'tlsv1.3',
    label: 'TLS 1.3',
  },
] as const

export default function RouteSSLConfigSection({ form }: RouteSSLConfigSectionProps) {
  const { t } = useI18n()

  return (
    <FieldGroup className="gap-4">
      <StoreFormCheckboxField
        state={form.no_tls_verify}
        title={t('i18n_config.route_field_no_tls_verify')}
        description={t('i18n_config.route_field_no_tls_verify_description')}
      />
      <Conditional state={form.no_tls_verify} on={noTLSVerify => noTLSVerify !== true}>
        <StoreFormInputField
          state={form.ssl_server_name}
          title={t('i18n_config.route_field_ssl_server_name')}
          description={t('i18n_config.route_field_ssl_server_name_description')}
        />
        <StoreFormInputField
          state={form.ssl_trusted_certificate}
          title={t('i18n_config.route_field_ssl_trusted_certificate')}
          description={t('i18n_config.route_field_ssl_trusted_certificate_description')}
        />
        <StoreFormInputField
          state={form.ssl_certificate}
          title={t('i18n_config.route_field_ssl_certificate')}
          description={t('i18n_config.route_field_ssl_certificate_description')}
        />
        <StoreFormInputField
          state={form.ssl_certificate_key}
          title={t('i18n_config.route_field_ssl_certificate_key')}
          description={t('i18n_config.route_field_ssl_certificate_key_description')}
        />
        <StoreFormMultiSelectField
          state={form.ssl_protocols.ensureArray()}
          title={t('i18n_config.route_field_ssl_protocols')}
          options={options}
          placeholder="TLS 1.3"
        />
      </Conditional>
    </FieldGroup>
  )
}
