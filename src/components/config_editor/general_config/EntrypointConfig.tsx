import { useEffect, useMemo } from 'react'
import { NamedListInput } from '@/components/form/NamedListInput'
import { StoreListInput } from '@/components/form/StoreListInput'
import { StoreMapInput } from '@/components/form/StoreMapInput'
import { StoreSelectField } from '@/components/store/Select'
import { StoreSwitchField } from '@/components/store/Switch'
import { StoreCodeMirrorField } from '@/components/ui/store/CodeMirror'
import { useI18n } from '@/components/i18n'
import { Card, CardContent } from '@/components/ui/card'
import { ConfigSchema, MiddlewareComposeSchema } from '@/types/godoxy'
import { blockRules } from '@/lib/codemirror/rules-block'
import type { MiddlewareFileRef } from '@/types/godoxy/middlewares/middlewares'
import { middlewareUseToSnakeCase } from '../middleware_compose/utils'
import { configStore } from '../store'
import { Conditional } from 'juststore'

const config = configStore.configObject
const proxyProtocolConfig = config.entrypoint.proxy_protocol.ensureObject()
const notFoundRules = config.entrypoint.rules.not_found.derived({
  from: value => value ?? '',
  to: value => (value ? value : undefined), // remove an empty rules block from the saved config
})

const legacySupportProxyProtocol = config.entrypoint.support_proxy_protocol.derived({
  from: v => v,
  to: v => (v ? v : undefined), // deprecated field: remove completely when it's toggled off
})

export default function EntrypointConfigContent() {
  return (
    <div className="flex flex-col gap-6">
      <EntrypointNetworkConfig />
      <EntrypointAccessLogConfig />
      <EntrypointMiddlewaresConfig />
      <EntrypointNotFoundRulesConfig />
    </div>
  )
}

function EntrypointNetworkConfig() {
  const { t } = useI18n()
  const profileNames = configStore.configObject.inbound_mtls_profiles.keys.use()

  useEffect(() => {
    const unsubscribe = proxyProtocolConfig.mode.subscribe(mode => {
      if (mode == 'disabled') {
        proxyProtocolConfig.trusted_proxies.reset()
      }
    })
    return unsubscribe
  })

  return (
    <Card>
      <CardContent className="flex flex-col gap-4">
        <Conditional
          state={legacySupportProxyProtocol}
          /* Only show it when set */
          on={value => value != null}
        >
          <StoreSwitchField
            state={legacySupportProxyProtocol}
            title={t('i18n_config.general_support_proxy_protocol_deprecated')}
            description={t('i18n_config.general_support_proxy_protocol_description')}
          />
        </Conditional>
        <StoreSelectField
          state={proxyProtocolConfig.mode}
          title={t('i18n_config.general_proxy_protocol_mode')}
          placeholder={t('i18n_config.general_select_mode')}
          description={t('i18n_config.general_proxy_protocol_mode_description')}
          options={['disabled', 'mixed', 'required']}
          capitalizeSelectItems={false}
          defaultValue="disabled"
        />
        <Conditional
          state={proxyProtocolConfig.mode}
          on={mode => mode != null && mode !== 'disabled'}
        >
          <StoreListInput
            card={false}
            grid={false}
            label={t('i18n_config.general_trusted_proxies')}
            placeholder={t('i18n_config.general_ip_or_cidr')}
            description={t('i18n_config.general_trusted_proxies_description')}
            state={proxyProtocolConfig.trusted_proxies.ensureArray()}
          />
        </Conditional>
        <div className="flex items-end gap-2">
          <StoreSelectField
            state={config.entrypoint.inbound_mtls_profile}
            title={t('i18n_config.general_global_inbound_mtls_profile')}
            placeholder={
              profileNames.length > 0
                ? t('i18n_config.general_select_trust_profile')
                : t('i18n_config.general_no_mtls_profiles')
            }
            description={t('i18n_config.general_global_inbound_mtls_profile_description')}
            options={[undefined, ...profileNames]}
            className="w-full"
            capitalizeSelectItems={false}
          />
        </div>
      </CardContent>
    </Card>
  )
}

function EntrypointAccessLogConfig() {
  const { t } = useI18n()
  return (
    <StoreMapInput
      label={t('i18n_config.general_access_log')}
      schema={ConfigSchema.definitions.RequestLogConfig}
      state={config.entrypoint.access_log.ensureObject()}
    />
  )
}

function EntrypointNotFoundRulesConfig() {
  const { t } = useI18n()
  return (
    <Card>
      <CardContent>
        <StoreCodeMirrorField
          state={notFoundRules}
          title={t('i18n_config.general_not_found_rules')}
          description={t('i18n_config.general_not_found_rules_description')}
          extensions={[blockRules()]}
          basicSetup
          readOnly={false}
          language="block"
          className="min-h-[300px] max-h-[50vh] rounded-md border"
        />
      </CardContent>
    </Card>
  )
}

function EntrypointMiddlewaresConfig() {
  const { t } = useI18n()
  const middlewares = config.entrypoint.middlewares.ensureObject().use()
  const workingValue = useMemo(() => {
    return Object.values(middlewares).map(item => ({
      ...item,
      use: middlewareUseToSnakeCase(item.use) as MiddlewareFileRef,
    }))
  }, [middlewares])

  return (
    <NamedListInput
      label={t('i18n_config.general_middlewares')}
      nameField="use"
      keyField="use"
      schema={MiddlewareComposeSchema.definitions.MiddlewareComposeItem}
      value={workingValue}
      onChange={config.entrypoint.middlewares.set}
    />
  )
}
