import { Link } from '@tanstack/react-router'
import { useI18n } from '@/components/i18n'

export function NotFound({ children }: { children?: React.ReactNode }) {
  const { t } = useI18n()
  return (
    <div className="space-y-2 p-2">
      <div className="text-gray-600 dark:text-gray-400">
        {children || <p>{t('i18n_errors.not_found_description')}</p>}
      </div>
      <p className="flex items-center gap-2 flex-wrap">
        <button
          type="button"
          onClick={() => window.history.back()}
          className="bg-emerald-500 text-white px-2 py-1 rounded-sm uppercase font-black text-sm"
        >
          {t('i18n_errors.go_back')}
        </button>
        <Link
          to="/"
          className="bg-cyan-600 text-white px-2 py-1 rounded-sm uppercase font-black text-sm"
        >
          {t('i18n_errors.start_over')}
        </Link>
      </p>
    </div>
  )
}
