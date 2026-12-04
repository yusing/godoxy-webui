import type { ErrorComponentProps } from '@tanstack/react-router'
import { Link, rootRouteId, useMatch, useRouter } from '@tanstack/react-router'
import { useI18n } from '@/components/i18n'

export function DefaultCatchBoundary({ error }: ErrorComponentProps) {
  const { t } = useI18n()
  const router = useRouter()
  const isRoot = useMatch({
    strict: false,
    select: state => state.id === rootRouteId,
  })

  console.error('DefaultCatchBoundary Error:', error)

  return (
    <div className="min-w-0 flex-1 p-4 flex flex-col items-center justify-center gap-6">
      <div className="text-center">
        <strong className="text-destructive">{t('i18n_errors.something_went_wrong')}</strong>
        <p className="mt-2 text-sm text-muted-foreground">
          {error instanceof Error ? error.message : String(error)}
        </p>
      </div>
      <div className="flex gap-2 items-center flex-wrap">
        <button
          type="button"
          onClick={() => {
            router.invalidate()
          }}
          className={`px-2 py-1 bg-gray-600 dark:bg-gray-700 rounded-sm text-white uppercase font-extrabold`}
        >
          {t('i18n_errors.try_again')}
        </button>
        {isRoot ? (
          <Link
            to="/"
            className={`px-2 py-1 bg-gray-600 dark:bg-gray-700 rounded-sm text-white uppercase font-extrabold`}
          >
            {t('i18n_errors.home')}
          </Link>
        ) : (
          <Link
            to="/"
            className={`px-2 py-1 bg-gray-600 dark:bg-gray-700 rounded-sm text-white uppercase font-extrabold`}
            onClick={e => {
              e.preventDefault()
              window.history.back()
            }}
          >
            {t('i18n_errors.go_back')}
          </Link>
        )}
      </div>
    </div>
  )
}
