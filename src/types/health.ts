import type {
  HealthInfoWithoutDetail,
  HealthJSON,
  HealthMap,
  HealthStatusString,
} from '@/lib/api'

export type HealthStatus = HealthStatusString
export type { HealthInfoWithoutDetail, HealthJSON, HealthMap }

export function isHealthyStatus(status?: HealthStatus | null): boolean {
  return status === 'healthy'
}

export function isUnhealthyStatus(status?: HealthStatus | null): boolean {
  return status === 'unhealthy' || status === 'error'
}
