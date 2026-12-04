import { StoreListInput } from '@/components/form/StoreListInput'
import { StoreMapInput } from '@/components/form/StoreMapInput'
import { ConfigSchema } from '@/types/godoxy'
import { useTranslation } from '@/i18n'
import { configStore } from '../store'

export default function RouteProviderConfigContent() {
  const { t } = useTranslation()
  const providers = configStore.configObject.providers
  return (
    <div className="flex flex-col gap-4">
      <StoreListInput
        card
        label={t('config.routeProviders.includeFiles')}
        state={providers.include.ensureArray()}
      />
      <StoreListInput
        card
        label={t('config.routeProviders.agents')}
        state={providers.agents.ensureArray()}
      />
      <StoreMapInput
        card
        label={t('config.routeProviders.docker')}
        state={providers.docker.ensureObject()}
        schema={ConfigSchema.definitions.Providers.properties.docker}
      />
    </div>
  )
}
