import { Play } from 'lucide-react'
import { toast } from 'sonner'
import { useTranslation } from '@/i18n'
import { Button } from '../ui/button'
import { store } from './store'
import { usePlayground } from './usePlayground'

export default function RunButton() {
  const { t } = useTranslation()
  const { execute, isLoading } = usePlayground()

  const runPlayground = () => {
    if (!store.rules.value?.trim()) {
      toast.error(t('playground.run.enterRulesError'))
      return
    }
    execute({
      rules: store.rules.value,
      mockRequest: store.mockRequest.value,
      mockResponse: store.mockResponse.value,
    })
  }

  return (
    <Button onClick={runPlayground} isLoading={isLoading} loadingText={t('playground.run.running')}>
      <Play className="size-4" /> <span>{t('playground.run.run')}</span>
    </Button>
  )
}
