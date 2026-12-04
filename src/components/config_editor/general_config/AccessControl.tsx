import { useMemo } from 'react'
import { StoreListInput } from '@/components/form/StoreListInput'
import { StoreMapInput } from '@/components/form/StoreMapInput'
import { StoreCheckboxField } from '@/components/store/Checkbox'
import { StoreRadioField } from '@/components/store/Radio'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { FieldGroup } from '@/components/ui/field'
import { ACLSchema } from '@/types/godoxy'
import { useTranslation } from '@/i18n'
import { configStore } from '../store'

const acl = configStore.configObject.acl
const aclNotify = configStore.state('configObject.acl.notify').ensureObject()

export default function AccessControlConfigContent() {
  const { t } = useTranslation()
  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle>{t('config.accessControl.behavior')}</CardTitle>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            <StoreRadioField
              state={acl.default.withDefault('allow')}
              title={t('common.default')}
              options={[
                { value: 'allow', label: t('config.accessControl.allow') },
                { value: 'deny', label: t('config.accessControl.deny') },
              ]}
            />
            <StoreCheckboxField
              state={acl.allow_local.withDefault(true)}
              title={t('config.accessControl.allowLocal')}
            />
          </FieldGroup>
        </CardContent>
      </Card>
      <StoreMapInput
        label={t('config.accessControl.logConfig')}
        schema={ACLSchema.definitions.ACLLogConfig}
        state={acl.log.ensureObject()}
      />
      <ACLNotifyConfig />
      <StoreListInput label={t('config.accessControl.allowList')} state={acl.allow.ensureArray()} />
      <StoreListInput label={t('config.accessControl.denyList')} state={acl.deny.ensureArray()} />
    </div>
  )
}

function ACLNotifyConfig() {
  const { t } = useTranslation()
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
      label={t('config.accessControl.notifyConfig')}
      schema={schema}
      state={aclNotify}
      readonly={providerNames.length === 0}
      placeholder={{
        key: 'to',
        value:
          providerNames.length === 0
            ? t('config.accessControl.noNotificationProviders')
            : undefined,
      }}
    />
  )
}
