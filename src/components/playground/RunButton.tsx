import { Play } from 'lucide-react'
import { toast } from 'sonner'
import { useI18n } from '@/components/i18n'
import { Button } from '../ui/button'
import { store } from './store'
import { usePlayground } from './usePlayground'

export default function RunButton() {
  const { t } = useI18n()
  const { execute, isLoading } = usePlayground()

  const runPlayground = () => {
    if (!store.rules.value?.trim()) {
      toast.error(t('i18n_playground.enter_rules_to_test'))
      return
    }
    execute({
      rules: store.rules.value,
      mockRequest: store.mockRequest.value,
      mockResponse: store.mockResponse.value,
    })
  }

  return (
    <Button
      onClick={runPlayground}
      isLoading={isLoading}
      loadingText={t('i18n_playground.running')}
    >
      <Play className="size-4" /> <span>{t('i18n_playground.run')}</span>
    </Button>
  )
}
