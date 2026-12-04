import { useI18n } from '@/components/i18n'
import type { HealthInfoWithoutDetail } from '@/lib/api'
import { cn } from '@/lib/utils'

export default function HealthBadge({
  status,
  compact,
}: {
  status: HealthInfoWithoutDetail['status'] | undefined
  compact?: boolean
}) {
  const { t } = useI18n()

  // Extract status string, default to 'unknown'
  const s = status ?? 'unknown'

  let label = t('i18n_health.unknown')
  let className = 'bg-muted text-muted-foreground'

  // Map status to label and color
  switch (s) {
    case 'healthy':
      label = compact ? t('i18n_health.ok') : t('i18n_health.healthy')
      className = 'bg-success/50 text-success-foreground'
      break
    case 'unhealthy':
    case 'error':
      label = compact
        ? t('i18n_health.err')
        : s === 'error'
          ? t('i18n_health.error')
          : t('i18n_health.unhealthy')
      className = 'bg-error/50 text-error-foreground'
      break
    case 'napping':
      label = compact ? t('i18n_health.nap') : t('i18n_health.napping')
      className = 'bg-warning/50 text-warning-foreground'
      break
    case 'starting':
      label = compact ? t('i18n_health.init') : t('i18n_health.starting')
      className = 'bg-info/50 text-info-foreground'
      break
    case 'unknown':
    default:
      label = compact ? '???' : t('i18n_health.unknown')
      className = 'bg-foreground/10 text-muted-foreground'
  }

  return (
    <span
      className={cn(
        'inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium',
        compact && 'rounded-full px-1.5 py-0 text-[10px] leading-4',
        className
      )}
    >
      {label}
    </span>
  )
}
