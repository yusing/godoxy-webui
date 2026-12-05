import { type FormState, type FormStore } from 'juststore'
import { useEffect } from 'react'
import { useAsync } from 'react-use'
import { StoreFormInputField } from '@/components/store/Input'
import { StoreFormSelectField } from '@/components/store/Select'
import { StoreFormSwitchField } from '@/components/store/Switch'
import { FieldSet } from '@/components/ui/field'
import { useTranslation } from '@/i18n'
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
  const { t } = useTranslation()
  const isHTTPOrStream = form.scheme.useCompute(
    scheme => utils.isHTTP(scheme) || utils.isStream(scheme)
  )
  const isTCP = form.scheme.useCompute(scheme => utils.isStream(scheme) && scheme === 'tcp')

  return (
    <>
      <div className="grid grid-cols-2 gap-4">
        <StoreFormSelectField
          state={form.scheme as FormState<string | undefined>}
          title={t('config.routeFiles.fields.scheme')}
          options={utils.routeSchemes}
        />
        <StoreFormInputField
          state={form.alias}
          title={t('config.routeFiles.fields.alias')}
          required
          placeholder={t('config.routeFiles.fields.aliasPlaceholder')}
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
            title={t('config.routeFiles.fields.relayProxyProtocol')}
          />
          <StoreFormSwitchField
            state={(form as FormStore<Routes.StreamRoute>).tls_termination}
            title={t('config.routeFiles.fields.tlsTermination')}
            description={t('config.routeFiles.fields.tlsTerminationDesc')}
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
  const { t } = useTranslation()
  const stream = form.scheme.useCompute(isStream)

  return (
    <FieldSet className="grid grid-cols-2 gap-4">
      <StoreFormInputField
        state={form.bind}
        title={t('config.routeFiles.fields.bindHost')}
        placeholder={details?.bind ?? '0.0.0.0'}
        type="ip"
      />
      <StoreFormInputField
        state={form.port.derived({
          from: v => utils.getListeningPort(v),
          to: v => utils.formatPort(v, utils.getProxyPort(form.port.value)),
        })}
        title={t('config.routeFiles.fields.listenPort')}
        placeholder={String(details?.port.listening || (stream ? '53' : '443'))}
        type="number"
        min={0}
        max={65535}
      />
      <StoreFormInputField
        state={(form as FormStore<Routes.ReverseProxyRoute>).host}
        title={t('config.routeFiles.fields.proxyHost')}
        placeholder={details?.host ?? 'localhost'}
      />
      <StoreFormInputField
        state={form.port.derived({
          from: v => utils.getProxyPort(v),
          to: v => utils.formatPort(utils.getListeningPort(form.port.value), v),
        })}
        title={t('config.routeFiles.fields.proxyPort')}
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
  const { t } = useTranslation()
  return (
    <FieldSet className="grid grid-cols-2 gap-4">
      <StoreFormInputField
        state={form.bind}
        title={t('config.routeFiles.fields.bindHost')}
        placeholder={details?.bind ?? '0.0.0.0'}
        type="ip"
      />
      <StoreFormInputField
        state={form.port.derived({
          from: v => utils.getListeningPort(v),
          to: v => utils.formatPort(v, undefined) as FileServerBindPort,
        })}
        title={t('config.routeFiles.fields.listenPort')}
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
  const { t } = useTranslation()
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
            ? t('config.routeFiles.fields.loading')
            : hasOptions
              ? t('config.routeFiles.fields.selectAgent')
              : t('config.routeFiles.fields.noAgentsFound')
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
  const { t } = useTranslation()
  if (!agent) {
    return <span className="font-medium">{t('config.routeFiles.fields.none')}</span>
  }
  return (
    <div className="flex flex-col">
      <span className="font-medium">
        {agent.name}@{agent.addr}
      </span>
      <div className="flex gap-1">
        <span className="text-xs text-muted-foreground">
          <span className="font-semibold">{t('config.routeFiles.fields.version')}</span>{' '}
          {agent.version}
        </span>
        <span className="text-xs text-muted-foreground">
          <span className="font-semibold">{t('config.routeFiles.fields.runtime')}</span>{' '}
          {agent.runtime}
        </span>
      </div>
    </div>
  )
}
