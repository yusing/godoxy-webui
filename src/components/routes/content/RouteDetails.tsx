import { yaml } from '@codemirror/lang-yaml'
import { ArrowRight, Info } from 'lucide-react'
import { Fragment } from 'react'
import { stringify as stringifyYAML } from 'yaml'
import { CodeBlock } from '@/components/CodeBlock'
import { CodeMirror } from '@/components/CodeMirror'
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
import { useTranslation } from '@/i18n'
import type { HealthJSON, IdlewatcherConfig } from '@/lib/api'
import { blockRulesHighlightShiki } from '@/lib/codemirror/rules-block-shiki'
import { formatDuration, formatGoDuration, formatRelTime } from '@/lib/format'
import { cn, getOwnValue } from '@/lib/utils'
import Logs from './Logs'
import LogsHeader, { getLogSourceBadgeText } from './LogsHeader'
import RouteResponseTimeChart from './ResponseTimeChart'

export default function RouteDetails() {
  const { t } = useTranslation()
  const routeKey = useSelectedRoute()
  const routeDetails = store.useCompute('routeDetails', data => getOwnValue(data, routeKey), [
    routeKey,
  ])

  const isStream = routeDetails?.scheme === 'tcp' || routeDetails?.scheme === 'udp'
  const isExcluded = routeDetails?.excluded
  const showHomepageConfiguration = !isStream && !isExcluded
  const showLogs = routeDetails?.container || routeDetails?.proxmox
  const logSourceBadge = showLogs
    ? getLogSourceBadgeText(routeDetails?.container, routeDetails?.proxmox)
    : ''
  const logType = routeDetails?.container
    ? t('routes.details.container')
    : routeDetails?.proxmox
      ? routeDetails.proxmox.vmid
        ? t('routes.details.proxmoxVm')
        : t('routes.details.proxmoxNode')
      : t('common.unknown')

  if (!routeKey) {
    return (
      <InlineEmpty
        title={t('routes.details.noRouteSelected')}
        description={t('routes.details.noRouteSelectedDesc')}
      />
    )
  }

  if (!routeDetails) {
    return (
      <InlineEmpty
        title={t('routes.details.noRouteDetails')}
        description={t('routes.details.noRouteDetailsDesc')}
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
              <span>{t('routes.details.logsTitle', { type: logType })}</span>
              <Tooltip>
                <TooltipTrigger>
                  <Info className="size-4" />
                </TooltipTrigger>
                <TooltipContent>
                  <Label className="text-xs">
                    <Kbd>
                      <KeyboardReturn /> Enter
                    </Kbd>{' '}
                    {t('routes.details.maximizeHint')}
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
            <CardTitle>{t('routes.details.basicInfo')}</CardTitle>
          </CardHeader>
          <CardContent>
            <DataList>
              {routeDetails.provider && (
                <DataListRow label={t('routes.details.provider')} value={routeDetails.provider} />
              )}
              <DataListRow label={t('routes.details.alias')} value={routeDetails.alias} />
              <DataListRow label={t('routes.details.agent')} value={routeDetails.agent} />
              <DataListRow label={t('routes.details.host')} value={routeDetails.host} />
              <DataListRow label={t('routes.details.scheme')} value={routeDetails.scheme} />
              <DataListRow
                label={t('routes.details.originUrl')}
                value={routeDetails.purl}
                className="break-all"
              />
              {routeDetails.lurl && (
                <DataListRow
                  label={t('routes.details.listeningUrl')}
                  value={routeDetails.lurl}
                  className="break-all"
                />
              )}
            </DataList>
          </CardContent>
        </Card>
        <Card size="sm" className="lg:col-span-2 px-2">
          <CardHeader>
            <CardTitle>{t('routes.details.responseTime')}</CardTitle>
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
            <CardTitle>{t('routes.details.status')}</CardTitle>
          </CardHeader>
          <CardContent>
            <DataList>
              <DataListRow
                label={t('routes.details.routeExcluded')}
                value={routeDetails.excluded ? t('common.yes') : t('common.no')}
              />
              {routeDetails.excluded_reason && (
                <DataListRow
                  label={t('routes.details.excludedReason')}
                  value={routeDetails.excluded_reason}
                />
              )}
              {routeDetails.health && (
                <>
                  <DataListRow
                    label={t('routes.details.status')}
                    value={routeDetails.health.status}
                  />
                  <DataListRow
                    label={t('routes.details.latency')}
                    value={formatDuration(routeDetails.health.latency, { unit: 'ms' })}
                  />
                  <DataListRow
                    label={t('routes.details.uptime')}
                    value={formatDuration(routeDetails.health.uptime, { unit: 's' })}
                  />
                  <DataListRow
                    label={t('routes.details.lastSeen')}
                    value={formatRelTime(routeDetails.health.lastSeen)}
                  />
                  {routeDetails.health?.detail && (
                    <DataListRow
                      label={t('routes.details.details')}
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
            <CardTitle>{t('routes.details.configuration')}</CardTitle>
          </CardHeader>
          <CardContent>
            <DataList>
              <DataListRow
                label={t('routes.details.responseHeaderTimeout')}
                value={formatGoDuration(routeDetails.response_header_timeout) || '60s'}
              />
              {!isStream && (
                <DataListRow
                  label={t('routes.details.compression')}
                  value={
                    routeDetails.disable_compression ? t('common.disabled') : t('common.enabled')
                  }
                />
              )}
              {routeDetails.scheme === 'https' && (
                <DataListRow
                  label={t('routes.details.tlsVerify')}
                  value={routeDetails.no_tls_verify ? t('common.disabled') : t('common.enabled')}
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
            <CardTitle>Health Check</CardTitle>
            <CardDescription>
              {routeDetails.container
                ? 'Docker health is preferred; these settings control GoDoxy fallback probing.'
                : 'GoDoxy probes the configured route target.'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <DataList>
              <DataListRow
                label={routeDetails.container ? 'Fallback Probe' : 'Enabled'}
                value={routeDetails.healthcheck.disable ? 'No' : 'Yes'}
              />
              <DataListRow label="Retries" value={routeDetails.healthcheck.retries} />
              <DataListRow
                label="Interval"
                value={formatGoDuration(routeDetails.healthcheck.interval)}
              />
              <DataListRow
                label="Timeout"
                value={formatGoDuration(routeDetails.healthcheck.timeout)}
              />
              <DataListRow
                label="Use GET"
                value={routeDetails.healthcheck.use_get ? 'Yes' : 'No'}
              />
              <DataListRow label="Path" value={routeDetails.healthcheck.path || '/'} />
            </DataList>
          </CardContent>
        </Card>
        {showHomepageConfiguration && (
          <Card size="sm" className="px-2">
            <CardHeader>
              <CardTitle>Homepage Configuration</CardTitle>
            </CardHeader>
            <CardContent>
              <DataList>
                <DataListRow
                  label="Favorite"
                  value={routeDetails.homepage.favorite ? 'Yes' : 'No'}
                />
                <DataListRow label="Show" value={routeDetails.homepage.show ? 'Yes' : 'No'} />
                <DataListRow label="Name" value={routeDetails.homepage.name} />
                <DataListRow label="Category" value={routeDetails.homepage.category} />
                <DataListRow label="Description" value={routeDetails.homepage.description} />
                <DataListRow label="Icon" value={routeDetails.homepage.icon} />
                <DataListRow label="URL" value={routeDetails.homepage.url} className="break-all" />
              </DataList>
            </CardContent>
          </Card>
        )}
      </div>
      {/* Rules */}
      {routeDetails.rules && routeDetails.rules.length > 0 && (
        <Card size="sm" className="px-2">
          <CardHeader>
            <CardTitle>Rules ({routeDetails.rules.length})</CardTitle>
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
              <CardTitle>{t('routes.details.containerInfo')}</CardTitle>
            </CardHeader>
            <CardContent>
              <DataList>
                <DataListRow
                  label={t('routes.details.name')}
                  value={routeDetails.container.container_name}
                />
                <DataListRow
                  label={t('routes.details.dockerHost')}
                  value={routeDetails.container.docker_cfg.url}
                />
                <DataListRow
                  label={t('routes.details.image')}
                  value={routeDetails.container.image.name}
                />
                <DataListRow
                  label={t('routes.details.containerId')}
                  value={routeDetails.container.container_id.slice(0, 12)}
                />
                <DataListRow
                  label={t('routes.details.network')}
                  value={routeDetails.container.network}
                />
                <DataListRow
                  label={t('routes.details.publicHostname')}
                  value={routeDetails.container.public_hostname}
                />
                <DataListRow
                  label={t('routes.details.privateHostname')}
                  value={routeDetails.container.private_hostname}
                />
                <DataListRow
                  label={t('routes.details.containerExclusion')}
                  value={routeDetails.container.exclude}
                />
              </DataList>
            </CardContent>
          </Card>

          <Card size="sm" className="px-2 rounded-t-none rounded-b-none">
            <CardHeader>
              <CardTitle>{t('routes.details.publicPorts')}</CardTitle>
            </CardHeader>
            <CardContent>
              <DataList
                fallback={
                  <InlineEmpty
                    title={t('routes.details.noPublicPorts')}
                    description={t('routes.details.noPublicPortsDesc')}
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
              <CardTitle>{t('routes.details.labels')}</CardTitle>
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
                  title={t('routes.details.noLabels')}
                  description={t('routes.details.noLabelsDesc')}
                />
              )}
            </CardContent>
          </Card>
          <Card
            size="sm"
            className={cn('px-2 rounded-t-none', routeDetails.container.errors && 'rounded-b-none')}
          >
            <CardHeader>
              <CardTitle>{t('routes.details.mounts')}</CardTitle>
            </CardHeader>
            <CardContent>
              <DataList
                fallback={
                  <InlineEmpty
                    title={t('routes.details.noMounts')}
                    description={t('routes.details.noMountsDesc')}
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
                <CardTitle>{t('routes.details.errors')}</CardTitle>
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
            <CardTitle>{t('routes.details.proxmox')}</CardTitle>
          </CardHeader>
          <CardContent>
            <DataList>
              <DataListRow label={t('routes.details.node')} value={routeDetails.proxmox.node} />
              <DataListRow label={t('routes.details.vmId')} value={routeDetails.proxmox.vmid} />
              <DataListRow label={t('routes.details.vmName')} value={routeDetails.proxmox.vmname} />
              <>
                {routeDetails.proxmox.services &&
                  routeDetails.proxmox.services.map((service, index) => (
                    <DataListRow
                      key={service}
                      label={t('routes.details.serviceN', { index: index + 1 })}
                      value={service}
                    />
                  ))}
              </>
              <>
                {routeDetails.proxmox.files &&
                  routeDetails.proxmox.files.map((file, index) => (
                    <DataListRow
                      key={file}
                      label={t('routes.details.fileN', { index: index + 1 })}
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
              <CardTitle>{t('routes.details.loadBalancerConfig')}</CardTitle>
            </CardHeader>
            <CardContent>
              <DataList>
                <DataListRow
                  label={t('routes.details.link')}
                  value={routeDetails.health.extra.config.link}
                />
                <DataListRow
                  label={t('routes.details.mode')}
                  value={routeDetails.health.extra.config.mode || 'roundrobin'}
                />
                <DataListRow
                  label={t('routes.details.sticky')}
                  value={routeDetails.health.extra.config.sticky ? t('common.yes') : t('common.no')}
                />
                <DataListRow
                  label={t('routes.details.stickyMaxAge')}
                  value={
                    routeDetails.health.extra.config.sticky_max_age
                      ? formatGoDuration(routeDetails.health.extra.config.sticky_max_age)
                      : t('common.default')
                  }
                />
                {/* <DataListRow
                  label="Weight"
                  value={String(routeDetails.health.extra.config.weight)}
                /> */}
                {routeDetails.health.extra.config.options &&
                  Object.keys(routeDetails.health.extra.config.options).length > 0 && (
                    <DataListRow
                      label={t('routes.details.options')}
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
                  <CardTitle>{t('routes.details.poolServers')}</CardTitle>
                  <CardDescription>{t('routes.details.poolServersDesc')}</CardDescription>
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
                              <DataListRow label={t('routes.details.status')} value={info.status} />
                            )}
                            <DataListRow
                              label={t('routes.details.latency')}
                              value={formatDuration(info.latency, {
                                unit: 'ms',
                              })}
                            />
                            <DataListRow
                              label={t('routes.details.uptime')}
                              value={formatDuration(info.uptime, {
                                unit: 's',
                              })}
                            />
                            {info.detail !== '' && (
                              <DataListRow label={t('routes.details.detail')} value={info.detail} />
                            )}
                            <DataListRow label={t('routes.details.url')} value={info.url} />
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
            <CardTitle>{t('routes.details.middlewares')}</CardTitle>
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
            <CardTitle>{t('routes.details.additionalConfig')}</CardTitle>
          </CardHeader>
          <CardContent>
            {routeDetails.access_log && (
              <div>
                <Title>{t('routes.details.accessLog')}</Title>
                <CodeMirror
                  className="mt-1"
                  value={stringifyYAML(routeDetails.access_log)}
                  extensions={[yaml()]}
                />
              </div>
            )}

            {routeDetails.idlewatcher && (
              <div>
                <Title>{t('routes.details.idleWatcher')}</Title>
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
