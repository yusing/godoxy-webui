import { useCallback, useMemo } from 'react'
import { NamedListInput } from '@/components/form/NamedListInput'
import { StoreListInput } from '@/components/form/StoreListInput'
import { StoreMapInput } from '@/components/form/StoreMapInput'
import { StoreSelectField } from '@/components/store/Select'
import { ConfigSchema, type Middlewares } from '@/types/godoxy'
import { useTranslation } from '@/i18n'
import { MiddlewareComposeSchema } from '@/types/godoxy'
import { RouteRulesSection } from '../config_editor/route_files/RouteRulesSection'
import type {
  MiddlewareComposeItem,
  MiddlewareFileRef,
} from '@/types/godoxy/middlewares/middlewares'
import { middlewareUseToSnakeCase } from '@/components/config_editor/middleware_compose/utils'
import { configStore } from '@/components/config_editor/store'

const webuiConfig = configStore.configObject.webui.ensureObject()

export default function WebUiServerRouteForm() {
  const { t } = useTranslation()
  const profileNames = configStore.configObject.inbound_mtls_profiles.keys.use()

  return (
    <div className="flex flex-col gap-4">
      <StoreListInput
        card={false}
        label={t('settings.webuiRoute.aliases')}
        description={t('settings.webuiRoute.aliasesDesc')}
        placeholder="godoxy / godoxy.example.com"
        state={webuiConfig.aliases.ensureArray()}
      />
      <StoreSelectField
        state={webuiConfig.inbound_mtls_profile}
        title={t('settings.webuiRoute.inboundMtlsProfile')}
        placeholder={
          profileNames.length > 0
            ? t('config.entrypoint.selectTrustProfile')
            : t('config.entrypoint.noMtlsProfiles')
        }
        description={t('settings.webuiRoute.inboundMtlsDesc')}
        options={[undefined, ...profileNames]}
        className="w-full md:max-w-lg"
        capitalizeSelectItems={false}
      />
      <StoreMapInput
        card={false}
        label={t('settings.webuiRoute.accessLog')}
        schema={ConfigSchema.definitions.RequestLogConfig}
        state={webuiConfig.access_log.ensureObject()}
      />
      <WebUIMiddlewaresSection />
      <WebUIRulesSection />
    </div>
  )
}

function WebUIMiddlewaresSection() {
  const { t } = useTranslation()
  const middlewares = webuiConfig.middlewares.use()
  const workingValue = useMemo((): MiddlewareComposeItem[] => {
    if (!middlewares) return []
    return Object.entries(middlewares).map(([k, v]) => ({
      use: middlewareUseToSnakeCase(k) as MiddlewareFileRef,
      ...v,
    }))
  }, [middlewares])

  const onChange = useCallback((data: MiddlewareComposeItem[]) => {
    webuiConfig.middlewares.set(
      data.reduce((acc, { use, ...rest }) => {
        // @ts-expect-error intended — map key is dynamic `name@file`
        acc[use] = rest
        return acc
      }, {} as Middlewares.MiddlewaresMap)
    )
  }, [])

  return (
    <NamedListInput
      card={false}
      label={t('settings.webuiRoute.middlewares')}
      nameField="use"
      keyField="use"
      schema={MiddlewareComposeSchema.definitions.MiddlewareComposeItem}
      value={workingValue}
      onChange={onChange}
    />
  )
}

function WebUIRulesSection() {
  const { t } = useTranslation()
  return (
    <div className="space-y-2">
      <div>
        <p className="text-sm font-medium">{t('settings.webuiRoute.rules')}</p>
        <p className="text-xs text-muted-foreground">{t('settings.webuiRoute.rulesDesc')}</p>
      </div>
      <RouteRulesSection rules={webuiConfig.rules} />
    </div>
  )
}
