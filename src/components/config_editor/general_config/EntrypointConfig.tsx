import { useEffect, useMemo } from 'react'
import { NamedListInput } from '@/components/form/NamedListInput'
import { StoreListInput } from '@/components/form/StoreListInput'
import { StoreMapInput } from '@/components/form/StoreMapInput'
import { StoreSelectField } from '@/components/store/Select'
import { StoreSwitchField } from '@/components/store/Switch'
import { StoreCodeMirrorField } from '@/components/ui/store/CodeMirror'
import { Card, CardContent } from '@/components/ui/card'
import { ConfigSchema, MiddlewareComposeSchema } from '@/types/godoxy'
import { useTranslation } from '@/i18n'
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
  const { t } = useTranslation()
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
            title={t('config.entrypoint.supportProxyProtocolDeprecated')}
            description={t('config.entrypoint.supportProxyProtocolDesc')}
          />
        </Conditional>
        <StoreSelectField
          state={proxyProtocolConfig.mode}
          title={t('config.entrypoint.proxyProtocolMode')}
          placeholder={t('config.entrypoint.selectMode')}
          description={t('config.entrypoint.proxyProtocolDesc')}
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
            label={t('config.entrypoint.trustedProxies')}
            placeholder={t('config.entrypoint.trustedProxiesPlaceholder')}
            description={t('config.entrypoint.trustedProxiesDesc')}
            state={proxyProtocolConfig.trusted_proxies.ensureArray()}
          />
        </Conditional>
        <div className="flex items-end gap-2">
          <StoreSelectField
            state={config.entrypoint.inbound_mtls_profile}
            title={t('config.entrypoint.globalInboundMtls')}
            placeholder={
              profileNames.length > 0
                ? t('config.entrypoint.selectTrustProfile')
                : t('config.entrypoint.noMtlsProfiles')
            }
            description={t('config.entrypoint.globalInboundMtlsDesc')}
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
  const { t } = useTranslation()
  return (
    <StoreMapInput
      label={t('config.entrypoint.accessLog')}
      schema={ConfigSchema.definitions.RequestLogConfig}
      state={config.entrypoint.access_log.ensureObject()}
    />
  )
}

function EntrypointNotFoundRulesConfig() {
  const { t } = useTranslation()
  return (
    <Card>
      <CardContent>
        <StoreCodeMirrorField
          state={notFoundRules}
          title={t('config.entrypoint.notFoundRules')}
          description={t('config.entrypoint.notFoundRulesDesc')}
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
  const { t } = useTranslation()
  const middlewares = config.entrypoint.middlewares.ensureObject().use()
  const workingValue = useMemo(() => {
    return Object.values(middlewares).map(item => ({
      ...item,
      use: middlewareUseToSnakeCase(item.use) as MiddlewareFileRef,
    }))
  }, [middlewares])

  return (
    <NamedListInput
      label={t('config.entrypoint.middlewares')}
      nameField="use"
      keyField="use"
      schema={MiddlewareComposeSchema.definitions.MiddlewareComposeItem}
      value={workingValue}
      onChange={config.entrypoint.middlewares.set}
    />
  )
}
