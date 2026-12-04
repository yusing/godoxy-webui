import { useMemo } from 'react'
import { StoreListInput } from '@/components/form/StoreListInput'
import { StoreMapInput } from '@/components/form/StoreMapInput'
import { useI18n } from '@/components/i18n'
import { StoreCheckboxField } from '@/components/store/Checkbox'
import { StoreRadioField } from '@/components/store/Radio'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { FieldGroup } from '@/components/ui/field'
import { ACLSchema } from '@/types/godoxy'
import { configStore } from '../store'

const acl = configStore.configObject.acl
const aclNotify = configStore.state('configObject.acl.notify').ensureObject()

export default function AccessControlConfigContent() {
  const { t } = useI18n()
  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle>{t('i18n_config.general_behavior')}</CardTitle>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            <StoreRadioField state={acl.default.withDefault('allow')} options={['allow', 'deny']} />
            <StoreCheckboxField
              state={acl.allow_local.withDefault(true)}
              title={t('i18n_config.general_allow_local_access')}
            />
          </FieldGroup>
        </CardContent>
      </Card>
      <StoreMapInput
        label={t('i18n_config.general_log_config')}
        schema={ACLSchema.definitions.ACLLogConfig}
        state={acl.log.ensureObject()}
      />
      <ACLNotifyConfig />
      <StoreListInput label={t('i18n_config.general_allow_list')} state={acl.allow.ensureArray()} />
      <StoreListInput label={t('i18n_config.general_deny_list')} state={acl.deny.ensureArray()} />
    </div>
  )
}

function ACLNotifyConfig() {
  const { t } = useI18n()
  const providerNames = configStore.configObject.providers.notification.useCompute(
    providers => providers?.map(provider => provider.name) ?? []
  )
  const schema = useMemo(() => {
    const s = structuredClone(ACLSchema.definitions.ACLConfig.properties.notify)
    if (providerNames.length === 0) {
      s.properties.to.type = 'string'
    } else {
      // @ts-expect-error this is correct
      s.properties.to.items.enum = providerNames
    }
    return s
  }, [providerNames])

  return (
    <StoreMapInput
      label={t('i18n_config.general_notify_config')}
      schema={schema}
      state={aclNotify}
      readonly={providerNames.length === 0}
      placeholder={{
        key: 'to',
        value:
          providerNames.length === 0
            ? t('i18n_config.general_no_notification_providers')
            : undefined,
      }}
    />
  )
}
