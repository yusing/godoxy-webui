import { Grid3X3 } from 'lucide-react'
import { useTranslation } from '@/i18n'

export default function AppCategoryEmpty() {
  const { t } = useTranslation()
  return (
    <div className="text-center py-12">
      <Grid3X3 className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
      <p className="text-muted-foreground">{t('home.empty.noAppsFound')}</p>
    </div>
  )
}
