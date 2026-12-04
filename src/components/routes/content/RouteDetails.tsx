import { yaml } from '@codemirror/lang-yaml'
import { ArrowRight, Info } from 'lucide-react'
import { Fragment } from 'react'
import { stringify as stringifyYAML } from 'yaml'
import { CodeBlock } from '@/components/CodeBlock'
import { CodeMirror } from '@/components/CodeMirror'
import { useI18n } from '@/components/i18n'
import { store, useSelectedRoute } from '@/components/routes/store'
import KeyboardReturn from '@/components/svg/keyboard-return'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { DataList, DataListRow } from '@/components/ui/data-list'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { Kbd } from '@/components/ui/kbd'
import { Label } from '@/components/ui/label'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import type { HealthJSON, HealthStatusString, IdlewatcherConfig } from '@/lib/api'
import { blockRulesHighlightShiki } from '@/lib/codemirror/rules-block-shiki'
import { formatDuration, formatGoDuration, formatRelTime } from '@/lib/format'
import { cn, getOwnValue } from '@/lib/utils'
import Logs from './Logs'
import LogsHeader, { getLogSourceBadgeText } from './LogsHeader'
import RouteResponseTimeChart from './ResponseTimeChart'

const healthStatusKeys: Record<HealthStatusString, string> = {
  error: 'i18n_common.error',
  healthy: 'i18n_health.healthy',
  napping: 'i18n_health.napping',
  starting: 'i18n_health.starting',
  unhealthy: 'i18n_health.unhealthy',
  unknown: 'i18n_health.unknown',
}

export default function RouteDetails() {
  const { t } = useI18n()
  const routeKey = useSelectedRoute()
  const routeDetails = store.useCompute('routeDetails', data => getOwnValue(data, routeKey), [
    routeKey,
  ])

  const isStream = routeDetails?.scheme === 'tcp' || routeDetails?.scheme === 'udp'
  const isExcluded = routeDetails?.excluded
  const showHomepageConfiguration = !isStream && !isExcluded
  const showLogs = routeDetails?.container || routeDetails?.proxmox
  const logSourceBadge = showLogs
    ? getLogSourceBadgeText(routeDetails?.container, routeDetails?.proxmox, t)
    : ''
  const logType = routeDetails?.container
    ? t('i18n_routes.container')
    : routeDetails?.proxmox
      ? routeDetails.proxmox.vmid
        ? t('i18n_routes.proxmox_vm')
        : t('i18n_routes.proxmox_node')
      : t('i18n_common.unknown')

  if (!routeKey) {
    return (
      <InlineEmpty
        title={t('i18n_routes.no_route_selected')}
        description={t('i18n_routes.no_route_selected_desc')}
      />
    )
  }

  if (!routeDetails) {
    return (
      <InlineEmpty
        title={t('i18n_routes.no_route_details')}
        description={t('i18n_routes.no_route_details_desc')}
      />
    )
  }

  // load balancer routes do not have healthcheck
  routeDetails.healthcheck ??= {
    disable: false,
    interval: 0,
    timeout: 0,
    retries: 0,
    use_get: false,
    path: '/',
  }

  return (
    <div className="space-y-4 w-full">
      {showLogs && (
        <Card size="sm" className="px-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <span>{t('i18n_routes.logs_title', { type: logType })}</span>
              <Tooltip>
                <TooltipTrigger>
                  <Info className="size-4" />
                </TooltipTrigger>
                <TooltipContent>
                  <Label className="text-xs">
                    <Kbd>
                      <KeyboardReturn /> Enter
                    </Kbd>{' '}
                    {t('i18n_routes.logs_maximize_hint')}
                  </Label>
                </TooltipContent>
              </Tooltip>
              <Badge variant="secondary" className="hidden lg:inline-flex max-w-[420px] truncate">
                {logSourceBadge}
              </Badge>
            </CardTitle>
            <CardDescription>
              <LogsHeader routeKey={routeKey} />
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Logs routeKey={routeKey} />
          </CardContent>
        </Card>
      )}
      {/* Basic Information */}
      <div className="space-y-2 lg:space-y-0 lg:grid lg:grid-cols-3 lg:gap-3 w-full">
        <Card size="sm" className="px-2">
          <CardHeader>
            <CardTitle>{t('i18n_routes.basic_information')}</CardTitle>
          </CardHeader>
          <CardContent>
            <DataList>
              {routeDetails.provider && (
                <DataListRow label={t('i18n_routes.provider')} value={routeDetails.provider} />
              )}
              <DataListRow label={t('i18n_routes.alias')} value={routeDetails.alias} />
              <DataListRow label={t('i18n_routes.agent')} value={routeDetails.agent} />
              <DataListRow label={t('i18n_routes.host')} value={routeDetails.host} />
              <DataListRow label={t('i18n_routes.scheme')} value={routeDetails.scheme} />
              <DataListRow
                label={t('i18n_routes.origin_url')}
                value={routeDetails.purl}
                className="break-all"
              />
              {routeDetails.lurl && (
                <DataListRow
                  label={t('i18n_routes.listening_url')}
                  value={routeDetails.lurl}
                  className="break-all"
                />
              )}
            </DataList>
          </CardContent>
        </Card>
        <Card size="sm" className="lg:col-span-2 px-2">
          <CardHeader>
            <CardTitle>{t('i18n_routes.response_time')}</CardTitle>
          </CardHeader>
          <CardContent className="-ml-6">
            <RouteResponseTimeChart />
          </CardContent>
        </Card>
      </div>
      {/* Ports */}
      {/* <Card size="sm">
        <CardHeader>
          <CardTitle>Ports</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Item title="Listening Port" value={routeDetails.port?.listening} />
            <Item title="Origin Port" value={routeDetails.port?.proxy} />
          </div>
        </CardContent>
      </Card> */}
      {/* Status & Configuration */}
      <div className="space-y-2 lg:space-y-0 lg:grid lg:grid-cols-2 lg:gap-3 w-full">
        <Card size="sm" className="px-2">
          <CardHeader>
            <CardTitle>{t('i18n_common.status')}</CardTitle>
          </CardHeader>
          <CardContent>
            <DataList>
              <DataListRow
                label={t('i18n_routes.route_excluded')}
                value={routeDetails.excluded ? t('i18n_common.yes') : t('i18n_common.no')}
              />
              {routeDetails.excluded_reason && (
                <DataListRow
                  label={t('i18n_routes.excluded_reason')}
                  value={routeDetails.excluded_reason}
                />
              )}
              {routeDetails.health && (
                <>
                  <DataListRow
                    label={t('i18n_common.status')}
                    value={t(healthStatusKeys[routeDetails.health.status])}
                  />
                  <DataListRow
                    label={t('i18n_routes.latency')}
                    value={formatDuration(routeDetails.health.latency, { unit: 'ms' })}
                  />
                  <DataListRow
                    label={t('i18n_stats.uptime')}
                    value={formatDuration(routeDetails.health.uptime, { unit: 's' })}
                  />
                  <DataListRow
                    label={t('i18n_routes.last_seen')}
                    value={formatRelTime(routeDetails.health.lastSeen)}
                  />
                  {routeDetails.health?.detail && (
                    <DataListRow
                      label={t('i18n_common.details')}
                      value={routeDetails.health.detail}
                    />
                  )}
                </>
              )}
            </DataList>
          </CardContent>
        </Card>
        <Card size="sm" className="px-2">
          <CardHeader>
            <CardTitle>{t('i18n_routes.configuration')}</CardTitle>
          </CardHeader>
          <CardContent>
            <DataList>
              <DataListRow
                label={t('i18n_routes.response_header_timeout')}
                value={formatGoDuration(routeDetails.response_header_timeout) || '60s'}
              />
              {!isStream && (
                <DataListRow
                  label={t('i18n_routes.compression')}
                  value={
                    routeDetails.disable_compression
                      ? t('i18n_common.disabled')
                      : t('i18n_common.enabled')
                  }
                />
              )}
              {routeDetails.scheme === 'https' && (
                <DataListRow
                  label={t('i18n_routes.tls_verify')}
                  value={
                    routeDetails.no_tls_verify
                      ? t('i18n_common.disabled')
                      : t('i18n_common.enabled')
                  }
                />
              )}
            </DataList>
          </CardContent>
        </Card>
      </div>
      {/* Health Check & Homepage Configuration */}
      <div
        className={cn(
          'space-y-2 lg:space-y-0 lg:grid lg:grid-cols-2 lg:gap-3 w-full',
          !showHomepageConfiguration && 'lg:grid-cols-1'
        )}
      >
        <Card size="sm" className="px-2">
          <CardHeader>
            <CardTitle>{t('i18n_routes.health_check')}</CardTitle>
            <CardDescription>
              {routeDetails.container
                ? t('i18n_routes.health_check_docker_desc')
                : t('i18n_routes.health_check_probe_desc')}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <DataList>
              <DataListRow
                label={
                  routeDetails.container
                    ? t('i18n_routes.fallback_probe')
                    : t('i18n_common.enabled')
                }
                value={
                  routeDetails.healthcheck.disable ? t('i18n_common.no') : t('i18n_common.yes')
                }
              />
              <DataListRow
                label={t('i18n_routes.retries')}
                value={routeDetails.healthcheck.retries}
              />
              <DataListRow
                label={t('i18n_routes.interval')}
                value={formatGoDuration(routeDetails.healthcheck.interval)}
              />
              <DataListRow
                label={t('i18n_routes.timeout')}
                value={formatGoDuration(routeDetails.healthcheck.timeout)}
              />
              <DataListRow
                label={t('i18n_routes.use_get')}
                value={
                  routeDetails.healthcheck.use_get ? t('i18n_common.yes') : t('i18n_common.no')
                }
              />
              <DataListRow
                label={t('i18n_routes.path')}
                value={routeDetails.healthcheck.path || '/'}
              />
            </DataList>
          </CardContent>
        </Card>
        {showHomepageConfiguration && (
          <Card size="sm" className="px-2">
            <CardHeader>
              <CardTitle>{t('i18n_routes.homepage_configuration')}</CardTitle>
            </CardHeader>
            <CardContent>
              <DataList>
                <DataListRow
                  label={t('i18n_routes.favorite')}
                  value={
                    routeDetails.homepage.favorite ? t('i18n_common.yes') : t('i18n_common.no')
                  }
                />
                <DataListRow
                  label={t('i18n_routes.show')}
                  value={routeDetails.homepage.show ? t('i18n_common.yes') : t('i18n_common.no')}
                />
                <DataListRow label={t('i18n_common.name')} value={routeDetails.homepage.name} />
                <DataListRow
                  label={t('i18n_routes.category')}
                  value={routeDetails.homepage.category}
                />
                <DataListRow
                  label={t('i18n_common.description')}
                  value={routeDetails.homepage.description}
                />
                <DataListRow label={t('i18n_routes.icon')} value={routeDetails.homepage.icon} />
                <DataListRow
                  label={t('i18n_routes.url')}
                  value={routeDetails.homepage.url}
                  className="break-all"
                />
              </DataList>
            </CardContent>
          </Card>
        )}
      </div>
      {/* Rules */}
      {routeDetails.rules && routeDetails.rules.length > 0 && (
        <Card size="sm" className="px-2">
          <CardHeader>
            <CardTitle>
              {t('i18n_routes.rules_title', { count: routeDetails.rules.length })}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {routeDetails.rules.map((rule, index) => (
                <Fragment key={rule.name || index}>
                  {rule.name && <div className="font-medium text-sm mb-2">{rule.name}</div>}
                  <CodeBlock
                    lang="block"
                    value={`${rule.on} {\n  ${rule.do}\n}`}
                    highlighter={blockRulesHighlightShiki}
                  />
                </Fragment>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
      {/* Container Information */}
      {routeDetails.container && (
        <div>
          <Card size="sm" className="px-2 rounded-b-none">
            <CardHeader>
              <CardTitle>{t('i18n_routes.container_information')}</CardTitle>
            </CardHeader>
            <CardContent>
              <DataList>
                <DataListRow
                  label={t('i18n_common.name')}
                  value={routeDetails.container.container_name}
                />
                <DataListRow
                  label={t('i18n_routes.docker_host')}
                  value={routeDetails.container.docker_cfg.url}
                />
                <DataListRow
                  label={t('i18n_routes.image')}
                  value={routeDetails.container.image.name}
                />
                <DataListRow
                  label={t('i18n_routes.container_id')}
                  value={routeDetails.container.container_id.slice(0, 12)}
                />
                <DataListRow
                  label={t('i18n_stats.network')}
                  value={routeDetails.container.network}
                />
                <DataListRow
                  label={t('i18n_routes.public_hostname')}
                  value={routeDetails.container.public_hostname}
                />
                <DataListRow
                  label={t('i18n_routes.private_hostname')}
                  value={routeDetails.container.private_hostname}
                />
                <DataListRow
                  label={t('i18n_routes.container_exclusion')}
                  value={routeDetails.container.exclude}
                />
              </DataList>
            </CardContent>
          </Card>

          <Card size="sm" className="px-2 rounded-t-none rounded-b-none">
            <CardHeader>
              <CardTitle>{t('i18n_routes.public_ports')}</CardTitle>
            </CardHeader>
            <CardContent>
              <DataList
                fallback={
                  <InlineEmpty
                    title={t('i18n_routes.no_public_ports')}
                    description={t('i18n_routes.no_public_ports_desc')}
                  />
                }
              >
                {Object.entries(routeDetails.container.public_ports || {}).map(([key, port]) => (
                  <DataListRow
                    key={key}
                    label={`${port.IP}:${port.PublicPort}`}
                    value={`${port.PrivatePort}/${port.Type}`}
                    seperator={<ArrowRight className="size-4" />}
                  />
                ))}
              </DataList>
            </CardContent>
          </Card>

          <Card size="sm" className="px-2 rounded-t-none rounded-b-none">
            <CardHeader>
              <CardTitle>{t('i18n_routes.labels')}</CardTitle>
            </CardHeader>
            <CardContent>
              {routeDetails.container.labels &&
              Object.keys(routeDetails.container.labels).length > 0 ? (
                <DataList>
                  {Object.entries(routeDetails.container.labels).map(([key, value]) => (
                    <DataListRow key={key} label={key} value={value} />
                  ))}
                </DataList>
              ) : (
                <InlineEmpty
                  title={t('i18n_routes.no_labels')}
                  description={t('i18n_routes.no_labels_desc')}
                />
              )}
            </CardContent>
          </Card>
          <Card
            size="sm"
            className={cn('px-2 rounded-t-none', routeDetails.container.errors && 'rounded-b-none')}
          >
            <CardHeader>
              <CardTitle>{t('i18n_routes.mounts')}</CardTitle>
            </CardHeader>
            <CardContent>
              <DataList
                fallback={
                  <InlineEmpty
                    title={t('i18n_routes.no_mounts')}
                    description={t('i18n_routes.no_mounts_desc')}
                  />
                }
              >
                {Object.entries(routeDetails.container?.mounts ?? {}).map(
                  ([source, destination]) => (
                    <DataListRow
                      key={source}
                      label={source}
                      value={destination}
                      seperator={<ArrowRight className="size-4" />}
                    />
                  )
                )}
              </DataList>
            </CardContent>
          </Card>

          {routeDetails.container.errors && (
            <Card size="sm" className="px-2 rounded-t-none">
              <CardHeader>
                <CardTitle>{t('i18n_stats.errors')}</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-sm text-error">{routeDetails.container.errors}</div>
              </CardContent>
            </Card>
          )}
        </div>
      )}
      {routeDetails.proxmox && (
        <Card size="sm" className="px-2">
          <CardHeader>
            <CardTitle>Proxmox</CardTitle>
          </CardHeader>
          <CardContent>
            <DataList>
              <DataListRow label={t('i18n_routes.node')} value={routeDetails.proxmox.node} />
              <DataListRow label={t('i18n_routes.vm_id')} value={routeDetails.proxmox.vmid} />
              <DataListRow
                label={t('i18n_routes.vm_name')}
                value={routeDetails.proxmox.vmname}
              />
              <>
                {routeDetails.proxmox.services &&
                  routeDetails.proxmox.services.map((service, index) => (
                    <DataListRow
                      key={service}
                      label={t('i18n_routes.service_index', { index: index + 1 })}
                      value={service}
                    />
                  ))}
              </>
              <>
                {routeDetails.proxmox.files &&
                  routeDetails.proxmox.files.map((file, index) => (
                    <DataListRow
                      key={file}
                      label={t('i18n_routes.file_index', { index: index + 1 })}
                      value={file}
                    />
                  ))}
              </>
            </DataList>
          </CardContent>
        </Card>
      )}
      {/* Load Balancer */}
      {routeDetails.health?.extra && (
        <div className="space-y-2">
          <Card size="sm" className="px-2">
            <CardHeader>
              <CardTitle>{t('i18n_routes.load_balancer_config')}</CardTitle>
            </CardHeader>
            <CardContent>
              <DataList>
                <DataListRow
                  label={t('i18n_routes.link')}
                  value={routeDetails.health.extra.config.link}
                />
                <DataListRow
                  label={t('i18n_routes.mode')}
                  value={routeDetails.health.extra.config.mode || 'roundrobin'}
                />
                <DataListRow
                  label={t('i18n_routes.sticky')}
                  value={
                    routeDetails.health.extra.config.sticky
                      ? t('i18n_common.yes')
                      : t('i18n_common.no')
                  }
                />
                <DataListRow
                  label={t('i18n_routes.sticky_max_age')}
                  value={
                    routeDetails.health.extra.config.sticky_max_age
                      ? formatGoDuration(routeDetails.health.extra.config.sticky_max_age)
                      : t('i18n_common.default')
                  }
                />
                {/* <DataListRow
                  label="Weight"
                  value={String(routeDetails.health.extra.config.weight)}
                /> */}
                {routeDetails.health.extra.config.options &&
                  Object.keys(routeDetails.health.extra.config.options).length > 0 && (
                    <DataListRow
                      label={t('i18n_routes.options')}
                      value={
                        <CodeBlock
                          lang="yaml"
                          value={stringifyYAML(routeDetails.health.extra.config.options)}
                          highlighter={blockRulesHighlightShiki}
                        />
                      }
                    />
                  )}
              </DataList>
            </CardContent>
          </Card>
          {routeDetails.health?.extra?.pool &&
            Object.keys(routeDetails.health.extra.pool).length > 0 && (
              <Card size="sm" className="px-2">
                <CardHeader>
                  <CardTitle>{t('i18n_routes.pool_servers')}</CardTitle>
                  <CardDescription>{t('i18n_routes.pool_servers_desc')}</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {Object.entries(routeDetails.health.extra.pool).map(([addr, entry]) => {
                      const info = entry as HealthJSON
                      return (
                        <div
                          key={addr}
                          className="rounded-md border border-border/60 bg-muted/20 p-3"
                        >
                          <div className="font-medium text-sm mb-2">{`${addr} (${info.name})`}</div>
                          <DataList>
                            {info.status && (
                              <DataListRow
                                label={t('i18n_common.status')}
                                value={t(healthStatusKeys[info.status])}
                              />
                            )}
                            <DataListRow
                              label={t('i18n_routes.latency')}
                              value={formatDuration(info.latency, {
                                unit: 'ms',
                              })}
                            />
                            <DataListRow
                              label={t('i18n_stats.uptime')}
                              value={formatDuration(info.uptime, {
                                unit: 's',
                              })}
                            />
                            {info.detail !== '' && (
                              <DataListRow label={t('i18n_routes.detail')} value={info.detail} />
                            )}
                            <DataListRow label={t('i18n_routes.url')} value={info.url} />
                          </DataList>
                        </div>
                      )
                    })}
                  </div>
                </CardContent>
              </Card>
            )}
        </div>
      )}
      {/* Middlewares */}
      {routeDetails.middlewares && Object.keys(routeDetails.middlewares).length > 0 && (
        <Card size="sm" className="px-2">
          <CardHeader>
            <CardTitle>{t('i18n_routes.middlewares')}</CardTitle>
          </CardHeader>
          <CardContent>
            <CodeMirror value={stringifyYAML(routeDetails.middlewares)} extensions={[yaml()]} />
          </CardContent>
        </Card>
      )}
      {/* Additional Configuration */}
      {(routeDetails.access_log || routeDetails.idlewatcher) && (
        <Card size="sm" className="px-2">
          <CardHeader>
            <CardTitle>{t('i18n_routes.additional_configuration')}</CardTitle>
          </CardHeader>
          <CardContent>
            {routeDetails.access_log && (
              <div>
                <Title>{t('i18n_routes.access_log')}</Title>
                <CodeMirror
                  className="mt-1"
                  value={stringifyYAML(routeDetails.access_log)}
                  extensions={[yaml()]}
                />
              </div>
            )}

            {routeDetails.idlewatcher && (
              <div>
                <Title>{t('i18n_routes.idle_watcher')}</Title>
                <CodeMirror
                  className="mt-1"
                  value={stringifyYAML(formatIdlewatcher(routeDetails.idlewatcher))}
                  extensions={[yaml()]}
                />
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}

function formatIdlewatcher(idlewatcher: IdlewatcherConfig) {
  return {
    ...idlewatcher,
    idle_timeout: formatGoDuration(idlewatcher.idle_timeout),
    wake_timeout: formatGoDuration(idlewatcher.wake_timeout),
    stop_timeout: formatGoDuration(idlewatcher.stop_timeout),
  }
}

function Title({ children }: { children: React.ReactNode }) {
  return <Label className="text-muted-foreground">{children}</Label>
}

function InlineEmpty({ title, description }: { title: string; description: string }) {
  return (
    <Empty className="sm:col-span-3 border-border/40 bg-muted/10 py-4">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Info className="size-4" />
        </EmptyMedia>
        <EmptyTitle>{title}</EmptyTitle>
        <EmptyDescription>{description}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent />
    </Empty>
  )
}
