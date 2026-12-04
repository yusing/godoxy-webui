import { StoreListInput } from '@/components/form/StoreListInput'
import { useI18n } from '@/components/i18n'
import { configStore } from '../store'

export default function DomainMatchingConfigContent() {
  const { t } = useI18n()
  return (
    <StoreListInput
      label={t('i18n_config.general_match_domains')}
      description={t('i18n_config.general_match_domains_description')}
      placeholder="example.com"
      state={configStore.configObject.match_domains.ensureArray()}
    />
  )
}
