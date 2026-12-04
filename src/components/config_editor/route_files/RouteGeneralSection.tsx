import { type FormState, type FormStore } from 'juststore'
import { useEffect, useMemo } from 'react'
import { useAsync } from 'react-use'
import { useI18n } from '@/components/i18n'
import { StoreFormInputField } from '@/components/store/Input'
import { StoreFormSelectField } from '@/components/store/Select'
import { StoreFormSwitchField } from '@/components/store/Switch'
import { FieldSet } from '@/components/ui/field'
import type { Agent, Route as RouteResponse } from '@/lib/api'
import { api } from '@/lib/api-client'
import type { Routes } from '@/types/godoxy'
import type { FileServerBindPort } from '@/types/godoxy/types'
import * as utils from './utils'

type RouteGeneralSectionProps = {
  form: FormStore<Routes.Route>
  details?: RouteResponse
}

export function RouteGeneralSection({ form, details }: RouteGeneralSectionProps) {
  const { t } = useI18n()
  const schemeOptions = useMemo(() => utils.getRouteSchemes(t), [t])
  const isHTTPOrStream = form.scheme.useCompute(
    scheme => utils.isHTTP(scheme) || utils.isStream(scheme)
  )
  const isTCP = form.scheme.useCompute(scheme => utils.isStream(scheme) && scheme === 'tcp')

  return (
    <>
      <div className="grid grid-cols-2 gap-4">
        <StoreFormSelectField
          state={form.scheme as FormState<string | undefined>}
          title={t('i18n_config.route_field_scheme')}
          options={schemeOptions}
        />
        <StoreFormInputField
          state={form.alias}
          title={t('i18n_config.route_field_alias')}
          required
          placeholder={t('i18n_config.route_field_alias_placeholder')}
        />
      </div>

      {isHTTPOrStream ? (
        <HostPortFields
          form={form as FormStore<Routes.ReverseProxyRoute | Routes.StreamRoute>}
          details={details}
        />
      ) : (
        <FileServerBindAddrFields
          form={form as FormStore<Routes.FileServerRoute>}
          details={details}
        />
      )}

      {isTCP && (
        <div className="flex flex-col gap-4">
          <StoreFormSwitchField
            state={(form as FormStore<Routes.StreamRoute>).relay_proxy_protocol_header}
            title={t('i18n_config.route_field_relay_proxy_protocol')}
          />
          <StoreFormSwitchField
            state={(form as FormStore<Routes.StreamRoute>).tls_termination}
            title={t('i18n_config.route_field_tls_termination')}
            description={t('i18n_config.route_field_tls_termination_description')}
          />
        </div>
      )}

      {isHTTPOrStream && (
        <AgentSelect state={(form as FormStore<Routes.ReverseProxyRoute>).agent} />
      )}
    </>
  )
}

function HostPortFields({
  form,
  details,
}: {
  form: FormStore<Routes.ReverseProxyRoute | Routes.StreamRoute>
  details?: RouteResponse
}) {
  const { t } = useI18n()
  const stream = form.scheme.useCompute(isStream)

  return (
    <FieldSet className="grid grid-cols-2 gap-4">
      <StoreFormInputField
        state={form.bind}
        title={t('i18n_config.route_field_bind_host')}
        placeholder={details?.bind ?? '0.0.0.0'}
        type="ip"
      />
      <StoreFormInputField
        state={form.port.derived({
          from: v => utils.getListeningPort(v),
          to: v => utils.formatPort(v, utils.getProxyPort(form.port.value)),
        })}
        title={t('i18n_config.route_field_listen_port')}
        placeholder={String(details?.port.listening || (stream ? '53' : '443'))}
        type="number"
        min={0}
        max={65535}
      />
      <StoreFormInputField
        state={(form as FormStore<Routes.ReverseProxyRoute>).host}
        title={t('i18n_config.route_field_proxy_host')}
        placeholder={details?.host ?? 'localhost'}
      />
      <StoreFormInputField
        state={form.port.derived({
          from: v => utils.getProxyPort(v),
          to: v => utils.formatPort(utils.getListeningPort(form.port.value), v),
        })}
        title={t('i18n_config.route_field_proxy_port')}
        placeholder={String(details?.port.proxy || (stream ? '53' : '3000'))}
        type="number"
        min={0}
        max={65535}
      />
    </FieldSet>
  )
}

function FileServerBindAddrFields({
  form,
  details,
}: {
  form: FormStore<Routes.FileServerRoute>
  details?: RouteResponse
}) {
  const { t } = useI18n()
  return (
    <FieldSet className="grid grid-cols-2 gap-4">
      <StoreFormInputField
        state={form.bind}
        title={t('i18n_config.route_field_bind_host')}
        placeholder={details?.bind ?? '0.0.0.0'}
        type="ip"
      />
      <StoreFormInputField
        state={form.port.derived({
          from: v => utils.getListeningPort(v),
          to: v => utils.formatPort(v, undefined) as FileServerBindPort,
        })}
        title={t('i18n_config.route_field_listen_port')}
        placeholder={String(details?.port.listening || '443')}
        type="number"
        min={0}
        max={65535}
      />
    </FieldSet>
  )
}

function isStream(scheme: string | undefined) {
  if (scheme === undefined) return false
  return scheme === 'tcp' || scheme === 'udp'
}

function AgentSelect({ state }: { state: FormState<string | undefined> }) {
  const { t } = useI18n()
  const {
    value: agentList,
    error,
    loading,
  } = useAsync(async () => await api.agent.list().then(res => res.data))

  const hasOptions = (agentList?.length ?? 0) > 0
  const options = agentList ? [undefined, ...agentList] : []

  useEffect(() => {
    if (error) {
      state.setError(error.message)
    }
  }, [error, state])

  return (
    <div className="flex items-end gap-2">
      <StoreFormSelectField
        state={state}
        placeholder={
          loading
            ? t('i18n_app.loading')
            : hasOptions
              ? t('i18n_config.route_field_select_agent')
              : t('i18n_config.route_field_no_agents')
        }
        options={options.map(agent => ({
          value: agent?.addr,
          label: <AgentSelectItem agent={agent} />,
        }))}
      />
    </div>
  )
}

function AgentSelectItem({ agent }: { agent: Agent | undefined }) {
  const { t } = useI18n()
  if (!agent) {
    return <span className="font-medium">{t('i18n_common.none')}</span>
  }
  return (
    <div className="flex flex-col">
      <span className="font-medium">
        {agent.name}@{agent.addr}
      </span>
      <div className="flex gap-1">
        <span className="text-xs text-muted-foreground">
          <span className="font-semibold">{t('i18n_config.route_agent_version')}</span>{' '}
          {agent.version}
        </span>
        <span className="text-xs text-muted-foreground">
          <span className="font-semibold">{t('i18n_config.route_agent_runtime')}</span>{' '}
          {agent.runtime}
        </span>
      </div>
    </div>
  )
}
