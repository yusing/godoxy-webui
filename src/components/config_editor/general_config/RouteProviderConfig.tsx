import { StoreListInput } from '@/components/form/StoreListInput'
import { StoreMapInput } from '@/components/form/StoreMapInput'
import { useI18n } from '@/components/i18n'
import { ConfigSchema } from '@/types/godoxy'
import { configStore } from '../store'

export default function RouteProviderConfigContent() {
  const { t } = useI18n()
  const providers = configStore.configObject.providers
  return (
    <div className="flex flex-col gap-4">
      <StoreListInput
        card
        label={t('i18n_config.general_include_files')}
        state={providers.include.ensureArray()}
      />
      <StoreListInput
        card
        label={t('i18n_config.general_agents')}
        state={providers.agents.ensureArray()}
      />
      <StoreMapInput
        card
        label="Docker"
        state={providers.docker.ensureObject()}
        schema={ConfigSchema.definitions.Providers.properties.docker}
      />
    </div>
  )
}
