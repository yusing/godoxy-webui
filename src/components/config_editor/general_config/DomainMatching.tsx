import { StoreListInput } from '@/components/form/StoreListInput'
import { useTranslation } from '@/i18n'
import { configStore } from '../store'

export default function DomainMatchingConfigContent() {
  const { t } = useTranslation()
  return (
    <StoreListInput
      label={t('config.domainMatching.matchDomains')}
      description={t('config.domainMatching.description')}
      placeholder="example.com"
      state={configStore.configObject.match_domains.ensureArray()}
    />
  )
}
