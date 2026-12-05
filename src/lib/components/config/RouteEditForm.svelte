<script lang="ts">
  import { onMount } from 'svelte'
  import { i18n } from '@/i18n/index.svelte'
  import type { Agent } from '@/lib/api'
  import { api } from '@/lib/api-client'
  import CodeMirrorEditor from '@/lib/components/common/CodeMirrorEditor.svelte'
  import {
    ListInput,
    NamedListInput,
    SectionedForm,
    cleanRecord,
    isPlainRecord,
    type FormSectionDef,
  } from '@/lib/components/form'
  import { Checkbox, Input, Select, Switch, Textarea, type SelectOption } from '@/lib/ui'
  import { STOP_METHODS, STOP_SIGNALS } from '@/types/godoxy/providers/idlewatcher'
  import { LOAD_BALANCE_MODES } from '@/types/godoxy/providers/loadbalance'
  import type { JSONSchema } from '@/types/schema'
  import { middlewareUseToSnakeCase } from './config-helpers'
  import {
    ROUTE_SCHEMES,
    TLS_PROTOCOLS,
    arrayToCsv,
    arrayToLines,
    csvToArray,
    encodeStreamPort,
    getCachedMtlsProfileKeys,
    getVisibleRouteSections,
    isFileServerScheme,
    isHttpScheme,
    isStreamScheme,
    linesToArray,
    middlewaresListToMap,
    middlewaresMapToList,
    parseStreamPort,
    stringifyRouteRules,
  } from './route-form-helpers'

  interface Props {
    alias: string
    route: Record<string, unknown>
    middlewareItemSchema?: JSONSchema | null
    aliasReadonly?: boolean
    scrollRoot?: HTMLElement | null
    onAliasChange?: (nextAlias: string) => void
    onChange: (nextRoute: Record<string, unknown>) => void
  }

  let {
    alias,
    route,
    middlewareItemSchema,
    aliasReadonly = false,
    scrollRoot = null,
    onAliasChange,
    onChange,
  }: Props = $props()

  const UNSET = '__godoxy_unset__'

  let agents = $state<Agent[]>([])
  let mtlsProfiles = $state<string[]>([])
  let activeSection = $state('general')

  onMount(() => {
    void api.agent
      .list()
      .then((res) => {
        agents = Array.isArray(res.data) ? res.data : []
      })
      .catch(() => {
        agents = []
      })
    void getCachedMtlsProfileKeys().then((keys) => {
      mtlsProfiles = keys
    })
  })

  const currentScheme = $derived(
    typeof route.scheme === 'string' && route.scheme.length > 0 ? route.scheme : 'http'
  )
  const isHTTP = $derived(isHttpScheme(currentScheme))
  const isStream = $derived(isStreamScheme(currentScheme))
  const isFS = $derived(isFileServerScheme(currentScheme))

  const visibleSectionIds = $derived(getVisibleRouteSections(currentScheme))
  const sections = $derived<FormSectionDef[]>(
    visibleSectionIds.map((id) => ({
      id,
      label: i18n.t(`config.routeForm.sections.${id}`),
    }))
  )

  const schemeOptions = $derived<SelectOption[]>(
    ROUTE_SCHEMES.map((s) => ({ value: s, label: s.toUpperCase() }))
  )

  const agentOptions = $derived<SelectOption[]>([
    { value: UNSET, label: i18n.t('form.noneOption') },
    ...agents.map((a) => ({
      value: a.name ?? a.addr ?? '',
      label: a.name ? `${a.name} (${a.addr})` : (a.addr ?? ''),
    })),
  ])

  const mtlsOptions = $derived<SelectOption[]>([
    { value: UNSET, label: i18n.t('form.noneOption') },
    ...mtlsProfiles.map((p) => ({ value: p, label: p })),
  ])

  const lbModeOptions = $derived<SelectOption[]>([
    { value: UNSET, label: i18n.t('form.noneOption') },
    ...LOAD_BALANCE_MODES.map((m) => ({ value: m, label: m })),
  ])

  const stopMethodOptions = $derived<SelectOption[]>([
    { value: UNSET, label: i18n.t('form.defaultOption', { value: 'stop' }) },
    ...STOP_METHODS.map((m) => ({ value: m, label: m })),
  ])

  const sigStopSignals = STOP_SIGNALS.filter((s) => s.startsWith('SIG'))
  const stopSignalOptions = $derived<SelectOption[]>([
    { value: UNSET, label: i18n.t('form.noneOption') },
    ...sigStopSignals.map((s) => ({ value: s, label: s })),
  ])

  const parsedPort = $derived(parseStreamPort(route.port))
  const lbObj = $derived<Record<string, unknown>>(
    isPlainRecord(route.load_balance) ? route.load_balance : {}
  )
  const hcObj = $derived<Record<string, unknown>>(
    isPlainRecord(route.healthcheck) ? route.healthcheck : {}
  )
  const pxObj = $derived<Record<string, unknown>>(
    isPlainRecord(route.proxmox) ? route.proxmox : {}
  )
  const iwObj = $derived<Record<string, unknown>>(
    isPlainRecord(route.idlewatcher) ? route.idlewatcher : {}
  )

  const sslProtocols = $derived<string[]>(
    Array.isArray(route.ssl_protocols) ? route.ssl_protocols.map(String) : []
  )

  const useDefaultSilence = $derived(hcObj.silence === undefined)

  function updateField(key: string, val: unknown) {
    const next = { ...route }
    if (val === undefined || val === '') {
      delete next[key]
    } else {
      next[key] = val
    }
    onChange(next)
  }

  function updateNested(sectionKey: string, fieldKey: string, val: unknown) {
    const base = isPlainRecord(route[sectionKey]) ? { ...(route[sectionKey] as Record<string, unknown>) } : {}
    if (val === undefined || val === '') {
      delete base[fieldKey]
    } else {
      base[fieldKey] = val
    }
    updateField(sectionKey, cleanRecord(base))
  }

  function updatePort(nextListen: string, nextProxy: string) {
    const encoded = encodeStreamPort(nextListen, nextProxy, currentScheme)
    updateField('port', encoded)
  }

  function toggleSslProtocol(proto: string, checked: boolean) {
    const next = TLS_PROTOCOLS.filter((p) =>
      p === proto ? checked : sslProtocols.includes(p)
    )
    updateField('ssl_protocols', next.length > 0 ? next : undefined)
  }

  function handleDefaultSilenceToggle(useDefault: boolean) {
    const base = isPlainRecord(route.healthcheck) ? { ...(route.healthcheck as Record<string, unknown>) } : {}
    if (useDefault) {
      delete base.silence
    } else {
      base.silence = []
    }
    updateField('healthcheck', cleanRecord(base))
  }
</script>

<SectionedForm
  {sections}
  bind:activeSection
  navPosition="left"
  {scrollRoot}
>
  {#snippet sectionContent(section)}
    {#if section.id === 'general'}
      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div class="space-y-1.5">
          <div class="text-xs font-medium text-foreground">
            {i18n.t('config.routeForm.scheme')}
          </div>
          <Select
            value={currentScheme}
            options={schemeOptions}
            ariaLabel={i18n.t('config.routeForm.scheme')}
            onValueChange={(val) => updateField('scheme', val === 'http' ? undefined : val)}
          />
        </div>

        <div class="space-y-1.5">
          <div class="flex items-center gap-1 text-xs font-medium text-foreground">
            <span>{i18n.t('config.routeForm.alias')}</span>
            <span class="text-destructive" aria-hidden="true">*</span>
          </div>
          <Input
            value={alias}
            disabled={aliasReadonly}
            placeholder="my-service"
            aria-label={i18n.t('config.routeForm.alias')}
            oninput={(e) => onAliasChange?.((e.currentTarget as HTMLInputElement).value)}
          />
        </div>

        {#if isHTTP || isStream}
          <div class="space-y-1.5">
            <div class="text-xs font-medium text-foreground">
              {i18n.t('config.routeForm.bind')}
            </div>
            <Input
              value={typeof route.bind === 'string' ? route.bind : ''}
              placeholder="0.0.0.0"
              aria-label={i18n.t('config.routeForm.bind')}
              oninput={(e) => updateField('bind', (e.currentTarget as HTMLInputElement).value)}
            />
          </div>

          <div class="space-y-1.5">
            <div class="text-xs font-medium text-foreground">
              {i18n.t('config.routeForm.host')}
            </div>
            <Input
              value={typeof route.host === 'string' ? route.host : ''}
              placeholder="localhost"
              aria-label={i18n.t('config.routeForm.host')}
              oninput={(e) => updateField('host', (e.currentTarget as HTMLInputElement).value)}
            />
          </div>

          <div class="space-y-1.5">
            <div class="text-xs font-medium text-foreground">
              {i18n.t('config.routeForm.listenPort')}
            </div>
            <Input
              value={parsedPort.listenPort}
              placeholder="8080"
              aria-label={i18n.t('config.routeForm.listenPort')}
              oninput={(e) => updatePort((e.currentTarget as HTMLInputElement).value, parsedPort.proxyPort)}
            />
          </div>

          <div class="space-y-1.5">
            <div class="text-xs font-medium text-foreground">
              {i18n.t('config.routeForm.proxyPort')}
            </div>
            <Input
              value={parsedPort.proxyPort}
              placeholder="80"
              aria-label={i18n.t('config.routeForm.proxyPort')}
              oninput={(e) => updatePort(parsedPort.listenPort, (e.currentTarget as HTMLInputElement).value)}
            />
          </div>

          <div class="space-y-1.5 sm:col-span-2">
            <div class="text-xs font-medium text-foreground">
              {i18n.t('config.routeForm.agent')}
            </div>
            <Select
              value={typeof route.agent === 'string' && route.agent ? route.agent : UNSET}
              options={agentOptions}
              ariaLabel={i18n.t('config.routeForm.agent')}
              onValueChange={(v) => updateField('agent', v === UNSET ? undefined : v)}
            />
          </div>
        {:else if isFS}
          <div class="space-y-1.5">
            <div class="text-xs font-medium text-foreground">
              {i18n.t('config.routeForm.bind')}
            </div>
            <Input
              value={typeof route.bind === 'string' ? route.bind : ''}
              placeholder="0.0.0.0"
              aria-label={i18n.t('config.routeForm.bind')}
              oninput={(e) => updateField('bind', (e.currentTarget as HTMLInputElement).value)}
            />
          </div>

          <div class="space-y-1.5">
            <div class="text-xs font-medium text-foreground">
              {i18n.t('config.routeForm.listenPort')}
            </div>
            <Input
              value={parsedPort.listenPort}
              placeholder="8080"
              aria-label={i18n.t('config.routeForm.listenPort')}
              oninput={(e) => updatePort((e.currentTarget as HTMLInputElement).value, '')}
            />
          </div>
        {/if}
      </div>

      {#if currentScheme === 'tcp'}
        <div class="space-y-3 border-t border-border/70 pt-3">
          <div class="flex items-center justify-between gap-3">
            <div class="text-xs font-medium text-foreground">
              {i18n.t('config.routeForm.relayProxyProtocol')}
            </div>
            <Switch
              checked={route.relay_proxy_protocol_header === true}
              ariaLabel={i18n.t('config.routeForm.relayProxyProtocol')}
              onCheckedChange={(c) => updateField('relay_proxy_protocol_header', c ? true : undefined)}
            />
          </div>
          <div class="flex items-center justify-between gap-3">
            <div class="text-xs font-medium text-foreground">
              {i18n.t('config.routeForm.tlsTermination')}
            </div>
            <Switch
              checked={route.tls_termination === true}
              ariaLabel={i18n.t('config.routeForm.tlsTermination')}
              onCheckedChange={(c) => updateField('tls_termination', c ? true : undefined)}
            />
          </div>
        </div>
      {/if}
    {:else if section.id === 'fileserver'}
      <div class="space-y-3">
        <div class="space-y-1.5">
          <div class="flex items-center gap-1 text-xs font-medium text-foreground">
            <span>{i18n.t('config.routeForm.root')}</span>
            <span class="text-destructive" aria-hidden="true">*</span>
          </div>
          <Input
            value={typeof route.root === 'string' ? route.root : ''}
            placeholder="/var/www/html"
            aria-label={i18n.t('config.routeForm.root')}
            oninput={(e) => updateField('root', (e.currentTarget as HTMLInputElement).value)}
          />
        </div>

        <label class="flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer">
          <Checkbox
            checked={route.spa === true}
            onCheckedChange={(c) => {
              const next = { ...route }
              if (c) {
                next.spa = true
              } else {
                delete next.spa
                delete next.index
              }
              onChange(next)
            }}
          />
          <span>{i18n.t('config.routeForm.spa')}</span>
        </label>

        {#if route.spa === true}
          <div class="space-y-1.5">
            <div class="text-xs font-medium text-foreground">
              {i18n.t('config.routeForm.index')}
            </div>
            <Input
              value={typeof route.index === 'string' ? route.index : ''}
              placeholder="/index.html"
              aria-label={i18n.t('config.routeForm.index')}
              oninput={(e) => updateField('index', (e.currentTarget as HTMLInputElement).value)}
            />
          </div>
        {/if}
      </div>
    {:else if section.id === 'http'}
      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div class="space-y-1.5">
          <div class="text-xs font-medium text-foreground">
            {i18n.t('config.routeForm.responseHeaderTimeout')}
          </div>
          <Input
            value={typeof route.response_header_timeout === 'string' ? route.response_header_timeout : ''}
            placeholder="60s"
            aria-label={i18n.t('config.routeForm.responseHeaderTimeout')}
            oninput={(e) => updateField('response_header_timeout', (e.currentTarget as HTMLInputElement).value)}
          />
        </div>

        <div class="space-y-1.5">
          <div class="text-xs font-medium text-foreground">
            {i18n.t('config.routeForm.maxConnsPerHost')}
          </div>
          <Input
            type="number"
            value={route.max_conns_per_host === undefined ? '' : String(route.max_conns_per_host)}
            placeholder="0"
            aria-label={i18n.t('config.routeForm.maxConnsPerHost')}
            oninput={(e) => {
              const raw = (e.currentTarget as HTMLInputElement).value
              updateField('max_conns_per_host', raw === '' ? undefined : Number(raw))
            }}
          />
        </div>

        <div class="flex items-center justify-between gap-3 sm:col-span-2">
          <div class="text-xs font-medium text-foreground">
            {i18n.t('config.routeForm.disableCompression')}
          </div>
          <Switch
            checked={route.disable_compression === true}
            ariaLabel={i18n.t('config.routeForm.disableCompression')}
            onCheckedChange={(c) => updateField('disable_compression', c ? true : undefined)}
          />
        </div>

        <div class="space-y-1.5">
          <div class="text-xs font-medium text-foreground">
            {i18n.t('config.routeForm.lbMode')}
          </div>
          <Select
            value={typeof lbObj.mode === 'string' && lbObj.mode ? lbObj.mode : UNSET}
            options={lbModeOptions}
            ariaLabel={i18n.t('config.routeForm.lbMode')}
            onValueChange={(v) => updateNested('load_balance', 'mode', v === UNSET ? undefined : v)}
          />
        </div>

        <div class="space-y-1.5">
          <div class="text-xs font-medium text-foreground">
            {i18n.t('config.routeForm.lbLink')}
          </div>
          <Input
            value={typeof lbObj.link === 'string' ? lbObj.link : ''}
            placeholder="backend-pool"
            aria-label={i18n.t('config.routeForm.lbLink')}
            oninput={(e) => updateNested('load_balance', 'link', (e.currentTarget as HTMLInputElement).value)}
          />
        </div>
      </div>
    {:else if section.id === 'ssl'}
      <div class="space-y-3">
        <div class="flex items-center justify-between gap-3">
          <div class="text-xs font-medium text-foreground">
            {i18n.t('config.routeForm.noTlsVerify')}
          </div>
          <Switch
            checked={route.no_tls_verify === true}
            ariaLabel={i18n.t('config.routeForm.noTlsVerify')}
            onCheckedChange={(c) => updateField('no_tls_verify', c ? true : undefined)}
          />
        </div>

        {#if route.no_tls_verify !== true}
          <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div class="space-y-1.5">
              <div class="text-xs font-medium text-foreground">
                {i18n.t('config.routeForm.sslServerName')}
              </div>
              <Input
                value={typeof route.ssl_server_name === 'string' ? route.ssl_server_name : ''}
                placeholder="example.com"
                oninput={(e) => updateField('ssl_server_name', (e.currentTarget as HTMLInputElement).value)}
              />
            </div>

            <div class="space-y-1.5">
              <div class="text-xs font-medium text-foreground">
                {i18n.t('config.routeForm.sslTrustedCert')}
              </div>
              <Input
                value={typeof route.ssl_trusted_certificate === 'string' ? route.ssl_trusted_certificate : ''}
                placeholder="/certs/ca.crt"
                oninput={(e) =>
                  updateField('ssl_trusted_certificate', (e.currentTarget as HTMLInputElement).value)}
              />
            </div>

            <div class="space-y-1.5">
              <div class="text-xs font-medium text-foreground">
                {i18n.t('config.routeForm.sslCert')}
              </div>
              <Input
                value={typeof route.ssl_certificate === 'string' ? route.ssl_certificate : ''}
                placeholder="/certs/client.crt"
                oninput={(e) => updateField('ssl_certificate', (e.currentTarget as HTMLInputElement).value)}
              />
            </div>

            <div class="space-y-1.5">
              <div class="text-xs font-medium text-foreground">
                {i18n.t('config.routeForm.sslCertKey')}
              </div>
              <Input
                value={typeof route.ssl_certificate_key === 'string' ? route.ssl_certificate_key : ''}
                placeholder="/certs/client.key"
                oninput={(e) =>
                  updateField('ssl_certificate_key', (e.currentTarget as HTMLInputElement).value)}
              />
            </div>
          </div>

          <div class="space-y-1.5">
            <div class="text-xs font-medium text-foreground">
              {i18n.t('config.routeForm.sslProtocols')}
            </div>
            <div class="flex flex-wrap gap-3">
              {#each TLS_PROTOCOLS as proto (proto)}
                <label class="flex items-center gap-1.5 font-mono text-xs text-foreground cursor-pointer">
                  <Checkbox
                    checked={sslProtocols.includes(proto)}
                    onCheckedChange={(c) => toggleSslProtocol(proto, Boolean(c))}
                  />
                  <span>{proto}</span>
                </label>
              {/each}
            </div>
          </div>
        {/if}
      </div>
    {:else if section.id === 'mtls'}
      <div class="space-y-1.5">
        <div class="text-xs font-medium text-foreground">
          {i18n.t('config.routeForm.inboundMtlsProfile')}
        </div>
        <Select
          value={typeof route.inbound_mtls_profile === 'string' && route.inbound_mtls_profile
            ? route.inbound_mtls_profile
            : UNSET}
          options={mtlsOptions}
          ariaLabel={i18n.t('config.routeForm.inboundMtlsProfile')}
          onValueChange={(v) => updateField('inbound_mtls_profile', v === UNSET ? undefined : v)}
        />
        {#if mtlsProfiles.length === 0}
          <p class="text-xs text-muted-foreground">
            {i18n.t('config.routeForm.noMtlsProfiles')}
          </p>
        {/if}
      </div>
    {:else if section.id === 'healthcheck'}
      <div class="space-y-3">
        <div class="flex items-center justify-between gap-3">
          <div class="text-xs font-medium text-foreground">
            {i18n.t('config.routeForm.hcDisable')}
          </div>
          <Switch
            checked={hcObj.disable === true}
            ariaLabel={i18n.t('config.routeForm.hcDisable')}
            onCheckedChange={(c) => updateNested('healthcheck', 'disable', c ? true : undefined)}
          />
        </div>

        {#if hcObj.disable !== true}
          <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div class="space-y-1.5">
              <div class="text-xs font-medium text-foreground">
                {i18n.t('config.routeForm.hcPath')}
              </div>
              <Input
                value={typeof hcObj.path === 'string' ? hcObj.path : ''}
                placeholder="/"
                oninput={(e) => updateNested('healthcheck', 'path', (e.currentTarget as HTMLInputElement).value)}
              />
            </div>

            <div class="flex items-center justify-between gap-3 pt-5">
              <div class="text-xs font-medium text-foreground">
                {i18n.t('config.routeForm.hcUseGet')}
              </div>
              <Switch
                checked={hcObj.use_get === true}
                ariaLabel={i18n.t('config.routeForm.hcUseGet')}
                onCheckedChange={(c) => updateNested('healthcheck', 'use_get', c ? true : undefined)}
              />
            </div>

            <div class="space-y-1.5">
              <div class="text-xs font-medium text-foreground">
                {i18n.t('config.routeForm.hcInterval')}
              </div>
              <Input
                value={typeof hcObj.interval === 'string' ? hcObj.interval : ''}
                placeholder="5s"
                oninput={(e) =>
                  updateNested('healthcheck', 'interval', (e.currentTarget as HTMLInputElement).value)}
              />
            </div>

            <div class="space-y-1.5">
              <div class="text-xs font-medium text-foreground">
                {i18n.t('config.routeForm.hcTimeout')}
              </div>
              <Input
                value={typeof hcObj.timeout === 'string' ? hcObj.timeout : ''}
                placeholder="5s"
                oninput={(e) =>
                  updateNested('healthcheck', 'timeout', (e.currentTarget as HTMLInputElement).value)}
              />
            </div>

            <div class="space-y-1.5">
              <div class="text-xs font-medium text-foreground">
                {i18n.t('config.routeForm.hcRetries')}
              </div>
              <Input
                type="number"
                value={hcObj.retries === undefined ? '' : String(hcObj.retries)}
                placeholder="3"
                oninput={(e) => {
                  const raw = (e.currentTarget as HTMLInputElement).value
                  updateNested('healthcheck', 'retries', raw === '' ? undefined : Number(raw))
                }}
              />
            </div>
          </div>
        {/if}

        <div class="space-y-2 border-t border-border/70 pt-3">
          <label class="flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer">
            <Checkbox
              checked={useDefaultSilence}
              onCheckedChange={(c) => handleDefaultSilenceToggle(Boolean(c))}
            />
            <span>{i18n.t('config.routeForm.useDefaultSilence')}</span>
          </label>

          {#if !useDefaultSilence}
            <ListInput
              label={i18n.t('config.routeForm.silenceWindows')}
              values={Array.isArray(hcObj.silence) ? hcObj.silence.map(String) : []}
              placeholder="02:00-04:30"
              setUndefinedWhenEmpty={false}
              onChange={(next) => updateNested('healthcheck', 'silence', next ?? [])}
            />
          {/if}
        </div>
      </div>
    {:else if section.id === 'proxmox'}
      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div class="space-y-1.5">
          <div class="text-xs font-medium text-foreground">
            {i18n.t('config.routeForm.proxmoxNode')}
          </div>
          <Input
            value={typeof pxObj.node === 'string' ? pxObj.node : ''}
            placeholder="pve"
            oninput={(e) => updateNested('proxmox', 'node', (e.currentTarget as HTMLInputElement).value)}
          />
        </div>

        <div class="space-y-1.5">
          <div class="text-xs font-medium text-foreground">
            {i18n.t('config.routeForm.proxmoxVmid')}
          </div>
          <Input
            type="number"
            value={pxObj.vmid === undefined ? '' : String(pxObj.vmid)}
            placeholder="100"
            oninput={(e) => {
              const raw = (e.currentTarget as HTMLInputElement).value
              updateNested('proxmox', 'vmid', raw === '' ? undefined : Math.trunc(Number(raw)))
            }}
          />
        </div>

        <div class="space-y-1.5 sm:col-span-2">
          <div class="text-xs font-medium text-foreground">
            {i18n.t('config.routeForm.proxmoxServices')}
          </div>
          <Input
            value={arrayToCsv(pxObj.services)}
            placeholder="nginx, postgresql"
            oninput={(e) =>
              updateNested('proxmox', 'services', csvToArray((e.currentTarget as HTMLInputElement).value))}
          />
        </div>

        <div class="space-y-1.5 sm:col-span-2">
          <div class="text-xs font-medium text-foreground">
            {i18n.t('config.routeForm.proxmoxFiles')}
          </div>
          <Textarea
            value={arrayToLines(pxObj.files)}
            placeholder="/var/log/nginx/access.log"
            rows={3}
            class="font-mono text-xs"
            oninput={(e) =>
              updateNested('proxmox', 'files', linesToArray((e.currentTarget as HTMLTextAreaElement).value))}
          />
        </div>
      </div>
    {:else if section.id === 'idlewatcher'}
      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div class="space-y-1.5">
          <div class="text-xs font-medium text-foreground">
            {i18n.t('config.routeForm.idleTimeout')}
          </div>
          <Input
            value={typeof iwObj.idle_timeout === 'string' ? iwObj.idle_timeout : ''}
            placeholder="10m"
            oninput={(e) =>
              updateNested('idlewatcher', 'idle_timeout', (e.currentTarget as HTMLInputElement).value)}
          />
        </div>

        <div class="space-y-1.5">
          <div class="text-xs font-medium text-foreground">
            {i18n.t('config.routeForm.wakeTimeout')}
          </div>
          <Input
            value={typeof iwObj.wake_timeout === 'string' ? iwObj.wake_timeout : ''}
            placeholder="30s"
            oninput={(e) =>
              updateNested('idlewatcher', 'wake_timeout', (e.currentTarget as HTMLInputElement).value)}
          />
        </div>

        <div class="space-y-1.5">
          <div class="text-xs font-medium text-foreground">
            {i18n.t('config.routeForm.stopTimeout')}
          </div>
          <Input
            value={typeof iwObj.stop_timeout === 'string' ? iwObj.stop_timeout : ''}
            placeholder="30s"
            oninput={(e) =>
              updateNested('idlewatcher', 'stop_timeout', (e.currentTarget as HTMLInputElement).value)}
          />
        </div>

        <div class="space-y-1.5">
          <div class="text-xs font-medium text-foreground">
            {i18n.t('config.routeForm.stopMethod')}
          </div>
          <Select
            value={typeof iwObj.stop_method === 'string' && iwObj.stop_method ? iwObj.stop_method : UNSET}
            options={stopMethodOptions}
            ariaLabel={i18n.t('config.routeForm.stopMethod')}
            onValueChange={(v) =>
              updateNested('idlewatcher', 'stop_method', v === UNSET ? undefined : v)}
          />
        </div>

        <div class="space-y-1.5">
          <div class="text-xs font-medium text-foreground">
            {i18n.t('config.routeForm.stopSignal')}
          </div>
          <Select
            value={typeof iwObj.stop_signal === 'string' && iwObj.stop_signal ? iwObj.stop_signal : UNSET}
            options={stopSignalOptions}
            ariaLabel={i18n.t('config.routeForm.stopSignal')}
            onValueChange={(v) =>
              updateNested('idlewatcher', 'stop_signal', v === UNSET ? undefined : v)}
          />
        </div>

        <div class="space-y-1.5">
          <div class="text-xs font-medium text-foreground">
            {i18n.t('config.routeForm.startEndpoint')}
          </div>
          <Input
            value={typeof iwObj.start_endpoint === 'string' ? iwObj.start_endpoint : ''}
            placeholder="/wake"
            oninput={(e) =>
              updateNested('idlewatcher', 'start_endpoint', (e.currentTarget as HTMLInputElement).value)}
          />
        </div>

        <div class="flex items-center justify-between gap-3 sm:col-span-2">
          <div class="text-xs font-medium text-foreground">
            {i18n.t('config.routeForm.noLoadingPage')}
          </div>
          <Switch
            checked={iwObj.no_loading_page === true}
            ariaLabel={i18n.t('config.routeForm.noLoadingPage')}
            onCheckedChange={(c) =>
              updateNested('idlewatcher', 'no_loading_page', c ? true : undefined)}
          />
        </div>

        <div class="space-y-1.5 sm:col-span-2">
          <div class="text-xs font-medium text-foreground">
            {i18n.t('config.routeForm.dependsOn')}
          </div>
          <Input
            value={arrayToCsv(iwObj.depends_on)}
            placeholder="db, redis"
            oninput={(e) =>
              updateNested('idlewatcher', 'depends_on', csvToArray((e.currentTarget as HTMLInputElement).value))}
          />
        </div>
      </div>
    {:else if section.id === 'middlewares'}
      <NamedListInput
        schema={middlewareItemSchema}
        keyField="use"
        normalizeKey={middlewareUseToSnakeCase}
        items={middlewaresMapToList(route.middlewares)}
        addLabel={i18n.t('config.entrypoint.addMiddleware')}
        onChange={(nextList) => updateField('middlewares', middlewaresListToMap(nextList))}
      />
    {:else if section.id === 'rules'}
      <CodeMirrorEditor
        language="rules-block"
        value={stringifyRouteRules(route.rules)}
        placeholder={i18n.t('playground.rulesPlaceholder')}
        minHeight="300px"
        maxHeight="50vh"
        onChange={(next) => updateField('rules', next.trim().length > 0 ? next : undefined)}
      />
    {/if}
  {/snippet}
</SectionedForm>
