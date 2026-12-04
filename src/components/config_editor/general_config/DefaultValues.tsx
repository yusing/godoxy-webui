import { StoreMapInput } from '@/components/form/StoreMapInput'
import { useI18n } from '@/components/i18n'
import { ConfigSchema } from '@/types/godoxy'
import { configStore } from '../store'

export default function DefaultValues() {
  const { t } = useI18n()
  return (
    <div className="flex flex-col gap-6">
      <StoreMapInput
        label={t('i18n_config.general_health_check')}
        state={configStore.configObject.defaults.healthcheck.ensureObject()}
        schema={ConfigSchema.properties.defaults.properties.healthcheck}
      />
    </div>
  )
}
