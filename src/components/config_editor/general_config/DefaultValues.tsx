import { StoreMapInput } from '@/components/form/StoreMapInput'
import { ConfigSchema } from '@/types/godoxy'
import { useTranslation } from '@/i18n'
import { configStore } from '../store'

export default function DefaultValues() {
  const { t } = useTranslation()
  return (
    <div className="flex flex-col gap-6">
      <StoreMapInput
        label={t('config.defaultValues.healthCheck')}
        state={configStore.configObject.defaults.healthcheck.ensureObject()}
        schema={ConfigSchema.properties.defaults.properties.healthcheck}
      />
    </div>
  )
}
