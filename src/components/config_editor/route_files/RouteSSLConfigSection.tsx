import { Conditional, type FormStore } from 'juststore'
import { StoreFormCheckboxField } from '@/components/store/Checkbox'
import { StoreFormInputField } from '@/components/store/Input'
import { StoreFormMultiSelectField } from '@/components/store/MultiSelect'
import { FieldGroup } from '@/components/ui/field'
import { useTranslation } from '@/i18n'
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
  const { t } = useTranslation()
  return (
    <FieldGroup className="gap-4">
      <StoreFormCheckboxField
        state={form.no_tls_verify}
        title={t('config.routeFiles.fields.noTlsVerify')}
        description={t('config.routeFiles.fields.noTlsVerifyDesc')}
      />
      <Conditional state={form.no_tls_verify} on={noTLSVerify => noTLSVerify !== true}>
        <StoreFormInputField
          state={form.ssl_server_name}
          title={t('config.routeFiles.fields.sslServerName')}
          description={t('config.routeFiles.fields.sslServerNameDesc')}
        />
        <StoreFormInputField
          state={form.ssl_trusted_certificate}
          title={t('config.routeFiles.fields.sslTrustedCertificate')}
          description={t('config.routeFiles.fields.sslTrustedCertificateDesc')}
        />
        <StoreFormInputField
          state={form.ssl_certificate}
          title={t('config.routeFiles.fields.sslCertificate')}
          description={t('config.routeFiles.fields.sslCertificateDesc')}
        />
        <StoreFormInputField
          state={form.ssl_certificate_key}
          title={t('config.routeFiles.fields.sslCertificateKey')}
          description={t('config.routeFiles.fields.sslCertificateKeyDesc')}
        />
        <StoreFormMultiSelectField
          state={form.ssl_protocols.ensureArray()}
          title={t('config.routeFiles.fields.sslProtocols')}
          options={options}
          placeholder="TLS 1.3"
        />
      </Conditional>
    </FieldGroup>
  )
}
