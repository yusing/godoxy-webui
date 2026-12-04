import { CircleCheck } from 'lucide-react'
import { useI18n } from '@/components/i18n'
import { GoDoxyErrorAlert } from '../GoDoxyError'
import { Alert, AlertDescription, AlertTitle } from '../ui/alert'
import { configStore } from './store'

export default function ConfigValidationError({ className }: { className?: string }) {
  const error = configStore.validateError.use()
  const { t } = useI18n()
  if (!error)
    return (
      <Alert variant="success" className={className}>
        <CircleCheck />
        <AlertTitle>{t('i18n_config.validation_valid')}</AlertTitle>
        <AlertDescription>{t('i18n_config.validation_valid_description')}</AlertDescription>
      </Alert>
    )
  return <GoDoxyErrorAlert title={t('i18n_common.error')} err={error} className={className} />
}
