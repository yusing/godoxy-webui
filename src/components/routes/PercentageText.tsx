import { useI18n } from '@/components/i18n'
import { store } from '@/components/routes/store'
import { formatPercent } from '@/lib/format'
import { cn, getOwnValue } from '@/lib/utils'

export default function RoutePercentageText({ routeKey }: { routeKey: string }) {
  const { t } = useI18n()
  const [uptime, downtime, idle] = store.useCompute(
    'uptime',
    data => [
      getOwnValue(data, routeKey)?.uptime ?? 0,
      getOwnValue(data, routeKey)?.downtime ?? 0,
      getOwnValue(data, routeKey)?.idle ?? 0,
    ],
    [routeKey]
  )
  if (uptime > 0) {
    return (
      <span className={cn('text-emerald-500')}>
        {t('i18n_routes.percent_up', { percent: formatPercent(uptime) })}
      </span>
    )
  }
  if (downtime > 0) {
    return (
      <span className={cn('text-rose-500')}>
        {t('i18n_routes.percent_down', { percent: formatPercent(downtime) })}
      </span>
    )
  }
  if (idle > 0) {
    return (
      <span className={cn('text-amber-500')}>
        {t('i18n_routes.percent_idle', { percent: formatPercent(idle) })}
      </span>
    )
  }
  return <span className="text-muted-foreground">{t('i18n_routes.percent_unknown')}</span>
}
