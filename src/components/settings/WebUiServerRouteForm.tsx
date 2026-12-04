import { useCallback, useMemo } from 'react'
import { useI18n } from '@/components/i18n'
import { NamedListInput } from '@/components/form/NamedListInput'
import { StoreListInput } from '@/components/form/StoreListInput'
import { StoreMapInput } from '@/components/form/StoreMapInput'
import { StoreSelectField } from '@/components/store/Select'
import { ConfigSchema, type Middlewares } from '@/types/godoxy'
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
  const { t } = useI18n()
  const profileNames = configStore.configObject.inbound_mtls_profiles.keys.use()

  return (
    <div className="flex flex-col gap-4">
      <StoreListInput
        card={false}
        label={t('i18n_servers.aliases')}
        description={t('i18n_servers.aliases_description')}
        placeholder="godoxy / godoxy.example.com"
        state={webuiConfig.aliases.ensureArray()}
      />
      <StoreSelectField
        state={webuiConfig.inbound_mtls_profile}
        title={t('i18n_servers.inbound_mtls_profile')}
        placeholder={
          profileNames.length > 0
            ? t('i18n_servers.select_trust_profile')
            : t('i18n_servers.no_mtls_profiles')
        }
        description={t('i18n_servers.inbound_mtls_profile_description')}
        options={[undefined, ...profileNames]}
        className="w-full md:max-w-lg"
        capitalizeSelectItems={false}
      />
      <StoreMapInput
        card={false}
        label={t('i18n_servers.access_log')}
        schema={ConfigSchema.definitions.RequestLogConfig}
        state={webuiConfig.access_log.ensureObject()}
      />
      <WebUIMiddlewaresSection />
      <WebUIRulesSection />
    </div>
  )
}

function WebUIMiddlewaresSection() {
  const { t } = useI18n()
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
      label={t('i18n_servers.middlewares')}
      nameField="use"
      keyField="use"
      schema={MiddlewareComposeSchema.definitions.MiddlewareComposeItem}
      value={workingValue}
      onChange={onChange}
    />
  )
}

function WebUIRulesSection() {
  const { t } = useI18n()

  return (
    <div className="space-y-2">
      <div>
        <p className="text-sm font-medium">{t('i18n_servers.rules')}</p>
        <p className="text-xs text-muted-foreground">{t('i18n_servers.rules_description')}</p>
      </div>
      <RouteRulesSection rules={webuiConfig.rules} />
    </div>
  )
}
