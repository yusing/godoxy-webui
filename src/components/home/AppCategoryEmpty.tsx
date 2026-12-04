import { Grid3X3 } from 'lucide-react'
import { useI18n } from '@/components/i18n'

export default function AppCategoryEmpty() {
  const { t } = useI18n()
  return (
    <div className="text-center py-12">
      <Grid3X3 className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
      <p className="text-muted-foreground">{t('i18n_home.no_apps_found')}</p>
    </div>
  )
}
