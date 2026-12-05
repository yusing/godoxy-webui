import { CircleCheck } from 'lucide-react'
import { useTranslation } from '@/i18n'
import { GoDoxyErrorAlert } from '../GoDoxyError'
import { Alert, AlertDescription, AlertTitle } from '../ui/alert'
import { configStore } from './store'

export default function ConfigValidationError({ className }: { className?: string }) {
  const { t } = useTranslation()
  const error = configStore.validateError.use()
  if (!error)
    return (
      <Alert variant="success" className={className}>
        <CircleCheck />
        <AlertTitle>{t('config.validation.validTitle')}</AlertTitle>
        <AlertDescription>{t('config.validation.validDesc')}</AlertDescription>
      </Alert>
    )
  return (
    <GoDoxyErrorAlert title={t('config.validation.errorTitle')} err={error} className={className} />
  )
}
