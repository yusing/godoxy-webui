import { Link } from '@tanstack/react-router'
import { useTranslation } from '@/i18n'

export function NotFound({ children }: { children?: React.ReactNode }) {
  const { t } = useTranslation()
  return (
    <div className="space-y-2 p-2">
      <div className="text-gray-600 dark:text-gray-400">
        {children || <p>{t('errors.pageNotFound')}</p>}
      </div>
      <p className="flex items-center gap-2 flex-wrap">
        <button
          type="button"
          onClick={() => window.history.back()}
          className="bg-emerald-500 text-white px-2 py-1 rounded-sm uppercase font-black text-sm"
        >
          {t('errors.goBack')}
        </button>
        <Link
          to="/"
          className="bg-cyan-600 text-white px-2 py-1 rounded-sm uppercase font-black text-sm"
        >
          {t('errors.startOver')}
        </Link>
      </p>
    </div>
  )
}
