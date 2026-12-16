import type { RealIP } from '../middlewares/middlewares'
import type { Duration } from '../types'

export const LOAD_BALANCE_MODES = [
  'round_robin',
  'least_conn',
  'ip_hash',
  'failover',
  'lowest_latency',
] as const
export type LoadBalanceMode = (typeof LOAD_BALANCE_MODES)[number]

export type LoadBalanceConfigBase = {
  /** Load-balancer alias
   *
   * @minLength 1
   */
  link: string
  /** Load-balance weight
   *
   * @minimum 0
   * @maximum 100
   */
  weight?: number
  /** Backend priority for failover mode (lower value = higher priority)
   *
   * @minimum 0
   * @default 0
   */
  priority?: number
  /** Prefer local backends over remote agent backends when healthy
   *
   * @default false
   */
  prefer_local?: boolean
  /** Retry the next healthy backend if dialing the selected backend fails
   *
   * @default false
   */
  retry_on_connect?: boolean
  /** Cooldown before failing back to a recovered higher-priority backend */
  failback_delay?: Duration
  /** Enable sticky sessions
   *
   * @default false
   */
  sticky?: boolean
  /** Maximum age of sticky sessions
   *
   * @default 1h
   */
  sticky_max_age?: Duration
}

export type LoadBalanceConfig = LoadBalanceConfigBase &
  (
    | { mode: undefined } // linking other routes
    | RoundRobinLoadBalanceConfig
    | LeastConnLoadBalanceConfig
    | IPHashLoadBalanceConfig
    | FailoverLoadBalanceConfig
    | LowestLatencyLoadBalanceConfig
  )

export type IPHashLoadBalanceConfig = {
  mode: 'ip_hash'
  /** Real IP config */
  options: RealIP
}

export type LeastConnLoadBalanceConfig = {
  mode: 'least_conn'
}

export type RoundRobinLoadBalanceConfig = {
  mode: 'round_robin'
}

export type FailoverLoadBalanceConfig = {
  mode: 'failover'
}

export type LowestLatencyLoadBalanceConfig = {
  mode: 'lowest_latency'
}
