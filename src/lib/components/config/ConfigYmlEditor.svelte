<script lang="ts">
  import { i18n } from '@/i18n/index.svelte'
  import CodeMirrorEditor from '@/lib/components/common/CodeMirrorEditor.svelte'
  import {
    FieldInput,
    ListInput,
    MapInput,
    NamedListInput,
    SectionedForm,
    cleanRecord,
    isPlainRecord,
    type FormSectionDef,
  } from '@/lib/components/form'
  import { Badge, RadioGroup, Select, Switch, type RadioOption, type SelectOption } from '@/lib/ui'
  import { getDescription, getTitle, type JSONSchema } from '@/types/schema'
  import AutocertConfigForm from './AutocertConfigForm.svelte'
  import AutocertInfo from './AutocertInfo.svelte'
  import {
    CONFIG_SECTIONS,
    middlewareUseToSnakeCase,
    sectionHasChanges,
    type LoadedConfigSchemas,
  } from './config-helpers'

  interface Props {
    config: Record<string, unknown>
    schemas: LoadedConfigSchemas
    changedPaths: string[]
    activeSection?: string
    scrollRoot?: HTMLElement | null
    onChange: (next: Record<string, unknown>) => void
    onSectionChange?: (id: string) => void
  }

  let {
    config,
    schemas,
    changedPaths,
    activeSection = $bindable('autocert'),
    scrollRoot = null,
    onChange,
    onSectionChange,
  }: Props = $props()

  let sectionedFormRef = $state<{ scrollToSection: (id: string) => void } | null>(null)

  export function scrollToSection(id: string): void {
    sectionedFormRef?.scrollToSection(id)
  }

  const sections = $derived<FormSectionDef[]>(
    CONFIG_SECTIONS.map((s) => ({
      id: s.id,
      label: i18n.t(`${s.i18nKey}.title`),
      description: i18n.t(`${s.i18nKey}.description`),
      dirty: sectionHasChanges(changedPaths, s.diffPaths),
    }))
  )

  const cfgProps = $derived(schemas.ConfigSchema.properties ?? {})
  const aclProps = $derived(schemas.ACLSchema.properties ?? {})
  const entrypointProps = $derived(cfgProps.entrypoint?.properties ?? {})
  const providersProps = $derived(cfgProps.providers?.properties ?? {})
  const defaultsProps = $derived(cfgProps.defaults?.properties ?? {})

  const UNSET = '__godoxy_unset__'

  const aclObj = $derived<Record<string, unknown>>(isPlainRecord(config.acl) ? config.acl : {})
  const entrypointObj = $derived<Record<string, unknown>>(
    isPlainRecord(config.entrypoint) ? config.entrypoint : {}
  )
  const providersObj = $derived<Record<string, unknown>>(
    isPlainRecord(config.providers) ? config.providers : {}
  )
  const defaultsObj = $derived<Record<string, unknown>>(
    isPlainRecord(config.defaults) ? config.defaults : {}
  )

  const mtlsProfileOptions = $derived.by<SelectOption[]>(() => {
    const names = isPlainRecord(config.inbound_mtls_profiles)
      ? Object.keys(config.inbound_mtls_profiles).filter(Boolean)
      : []
    const current =
      typeof entrypointObj.inbound_mtls_profile === 'string'
        ? entrypointObj.inbound_mtls_profile
        : ''
    if (current && !names.includes(current)) {
      names.push(current)
    }
    return [
      { value: UNSET, label: i18n.t('form.noneOption') },
      ...names.map((name) => ({ value: name, label: name })),
    ]
  })

  const notificationProviderNames = $derived.by<string[]>(() => {
    const raw = providersObj.notification
    if (!Array.isArray(raw)) return []
    const names: string[] = []
    for (const item of raw) {
      if (!isPlainRecord(item)) continue
      const candidate =
        (typeof item.name === 'string' && item.name.trim()) ||
        (typeof item.provider === 'string' && item.provider.trim()) ||
        ''
      if (candidate && !names.includes(candidate)) {
        names.push(candidate)
      }
    }
    return names
  })

  const aclNotifyObj = $derived<Record<string, unknown>>(
    isPlainRecord(aclObj.notify) ? aclObj.notify : {}
  )
  const aclNotifyProps = $derived(aclProps.notify?.properties ?? {})
  const aclNotifyToSchema = $derived.by<JSONSchema | undefined>(() => {
    const base = aclNotifyProps.to
    if (!base || notificationProviderNames.length === 0) return base
    return {
      ...base,
      items: {
        anyOf: [
          { type: 'string' },
          ...notificationProviderNames.map((name) => ({ type: 'string', const: name })),
        ],
      },
    }
  })

  const proxyProtocolObj = $derived<Record<string, unknown>>(
    isPlainRecord(entrypointObj.proxy_protocol) ? entrypointObj.proxy_protocol : {}
  )
  const proxyProtocolProps = $derived(entrypointProps.proxy_protocol?.properties ?? {})
  const proxyProtocolMode = $derived(
    typeof proxyProtocolObj.mode === 'string' ? proxyProtocolObj.mode : undefined
  )

  const aclDefaultOptions = $derived<RadioOption[]>([
    {
      value: 'allow',
      label: i18n.t('config.acl.defaultAllow'),
      description: i18n.t('config.acl.defaultAllowDesc'),
    },
    {
      value: 'deny',
      label: i18n.t('config.acl.defaultDeny'),
      description: i18n.t('config.acl.defaultDenyDesc'),
    },
  ])

  function updateRoot(key: string, val: unknown) {
    const next = { ...config }
    if (val === undefined) {
      delete next[key]
    } else {
      next[key] = val
    }
    onChange(next)
  }

  function updateAcl(key: string, val: unknown) {
    const nextAcl = { ...aclObj }
    if (val === undefined) {
      delete nextAcl[key]
    } else {
      nextAcl[key] = val
    }
    updateRoot('acl', cleanRecord(nextAcl))
  }

  function updateEntrypoint(key: string, val: unknown) {
    const nextEp = { ...entrypointObj }
    if (val === undefined) {
      delete nextEp[key]
    } else {
      nextEp[key] = val
    }
    updateRoot('entrypoint', cleanRecord(nextEp))
  }

  function updateEntrypointNotFoundRule(nextRules: string) {
    const existingRules = isPlainRecord(entrypointObj.rules) ? { ...entrypointObj.rules } : {}
    if (nextRules.trim().length === 0) {
      delete existingRules.not_found
    } else {
      existingRules.not_found = nextRules
    }
    updateEntrypoint('rules', cleanRecord(existingRules))
  }

  function updateProviders(key: string, val: unknown) {
    const nextProviders = { ...providersObj }
    if (val === undefined) {
      delete nextProviders[key]
    } else {
      nextProviders[key] = val
    }
    updateRoot('providers', cleanRecord(nextProviders))
  }

  function updateDefaults(key: string, val: unknown) {
    const nextDefaults = { ...defaultsObj }
    if (val === undefined) {
      delete nextDefaults[key]
    } else {
      nextDefaults[key] = val
    }
    updateRoot('defaults', cleanRecord(nextDefaults))
  }
</script>

<SectionedForm
  bind:this={sectionedFormRef}
  {sections}
  bind:activeSection
  syncQueryParam="section"
  showNav={false}
  {scrollRoot}
  {onSectionChange}
>
  {#snippet sectionContent(section)}
    {#if section.id === 'autocert'}
      <div class="space-y-5">
        <AutocertInfo />

        <div class="space-y-3 border-t border-border/70 pt-4">
          <h3 class="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {i18n.t('config.autocert.configHeading')}
          </h3>
          <AutocertConfigForm
            autocertSchema={schemas.AutocertSchema}
            value={isPlainRecord(config.autocert) ? config.autocert : undefined}
            allowExtra
            onChange={(next) => updateRoot('autocert', next)}
          />
        </div>

        <div class="space-y-3 border-t border-border/70 pt-4">
          <MapInput
            schema={cfgProps.inbound_mtls_profiles}
            fieldKey="inbound_mtls_profiles"
            label={i18n.t('config.autocert.mtlsProfiles')}
            value={isPlainRecord(config.inbound_mtls_profiles)
              ? config.inbound_mtls_profiles
              : undefined}
            keyPlaceholder={i18n.t('config.autocert.mtlsProfileKeyPlaceholder')}
            addLabel={i18n.t('config.autocert.addMtlsProfile')}
            onChange={(next) => updateRoot('inbound_mtls_profiles', next)}
          />
        </div>
      </div>
    {:else if section.id === 'access-control'}
      <div class="space-y-4">
        <div class="space-y-1.5">
          <div class="text-xs font-medium text-foreground">
            {i18n.t('config.acl.defaultAction')}
          </div>
          <RadioGroup
            value={aclObj.default === 'deny' ? 'deny' : 'allow'}
            options={aclDefaultOptions}
            orientation="horizontal"
            onValueChange={(val) => updateAcl('default', val)}
          />
        </div>

        <FieldInput
          schema={aclProps.allow_local}
          fieldKey="allow_local"
          value={aclObj.allow_local}
          onChange={(val) => updateAcl('allow_local', val)}
        />

        <ListInput
          schema={aclProps.allow}
          fieldKey="allow"
          values={Array.isArray(aclObj.allow) ? aclObj.allow.map(String) : undefined}
          placeholder="ip:192.168.1.1 / cidr:10.0.0.0/8 / country:US"
          onChange={(val) => updateAcl('allow', val)}
        />

        <ListInput
          schema={aclProps.deny}
          fieldKey="deny"
          values={Array.isArray(aclObj.deny) ? aclObj.deny.map(String) : undefined}
          placeholder="ip:1.2.3.4 / cidr:203.0.113.0/24"
          onChange={(val) => updateAcl('deny', val)}
        />

        <div class="space-y-3 rounded-md border-l-2 border-border/70 bg-muted/25 p-3.5">
          <div class="space-y-0.5">
            <div class="text-xs font-semibold text-foreground">
              {getTitle(aclProps.notify, 'notify', i18n.tSchema)}
            </div>
            {#if getDescription(aclProps.notify, i18n.tSchema)}
              <p class="text-xs text-muted-foreground">
                {getDescription(aclProps.notify, i18n.tSchema)}
              </p>
            {/if}
          </div>
          <FieldInput
            schema={aclNotifyProps.include_allowed}
            fieldKey="include_allowed"
            value={aclNotifyObj.include_allowed}
            onChange={(val) => {
              const next = { ...aclNotifyObj, include_allowed: val }
              updateAcl('notify', cleanRecord(next))
            }}
          />
          <FieldInput
            schema={aclNotifyProps.interval}
            fieldKey="interval"
            value={aclNotifyObj.interval}
            onChange={(val) => {
              const next = { ...aclNotifyObj, interval: val }
              updateAcl('notify', cleanRecord(next))
            }}
          />
          <ListInput
            schema={aclNotifyToSchema}
            fieldKey="to"
            values={Array.isArray(aclNotifyObj.to) ? aclNotifyObj.to.map(String) : undefined}
            placeholder={notificationProviderNames[0] ?? 'discord'}
            onChange={(val) => {
              const next = { ...aclNotifyObj, to: val }
              updateAcl('notify', cleanRecord(next))
            }}
          />
        </div>

        <div class="rounded-md border-l-2 border-border/70 bg-muted/25 p-3.5">
          <MapInput
            schema={aclProps.log}
            fieldKey="log"
            value={isPlainRecord(aclObj.log) ? aclObj.log : undefined}
            onChange={(val) => updateAcl('log', val)}
          />
        </div>
      </div>
    {:else if section.id === 'entrypoint'}
      <div class="space-y-4">
        <div class="space-y-1.5">
          <div class="text-xs font-medium text-foreground">
            {getTitle(entrypointProps.inbound_mtls_profile, 'inbound_mtls_profile', i18n.tSchema)}
          </div>
          <Select
            value={typeof entrypointObj.inbound_mtls_profile === 'string' &&
            entrypointObj.inbound_mtls_profile
              ? entrypointObj.inbound_mtls_profile
              : UNSET}
            options={mtlsProfileOptions}
            ariaLabel={getTitle(
              entrypointProps.inbound_mtls_profile,
              'inbound_mtls_profile',
              i18n.tSchema
            )}
            onValueChange={(val) =>
              updateEntrypoint('inbound_mtls_profile', val === UNSET ? undefined : val)}
          />
          {#if getDescription(entrypointProps.inbound_mtls_profile, i18n.tSchema)}
            <p class="text-xs text-muted-foreground">
              {getDescription(entrypointProps.inbound_mtls_profile, i18n.tSchema)}
            </p>
          {/if}
        </div>

        <FieldInput
          schema={entrypointProps.strict_sni}
          fieldKey="strict_sni"
          value={entrypointObj.strict_sni}
          onChange={(val) => updateEntrypoint('strict_sni', val)}
        />

        <div class="space-y-3 rounded-md border-l-2 border-border/70 bg-muted/25 p-3.5">
          <div class="space-y-0.5">
            <div class="text-xs font-semibold text-foreground">
              {getTitle(entrypointProps.proxy_protocol, 'proxy_protocol', i18n.tSchema)}
            </div>
            {#if getDescription(entrypointProps.proxy_protocol, i18n.tSchema)}
              <p class="text-xs text-muted-foreground">
                {getDescription(entrypointProps.proxy_protocol, i18n.tSchema)}
              </p>
            {/if}
          </div>
          <FieldInput
            schema={proxyProtocolProps.mode}
            fieldKey="mode"
            value={proxyProtocolMode}
            onChange={(val) => {
              if (val === undefined) {
                updateEntrypoint('proxy_protocol', undefined)
                return
              }
              const next: Record<string, unknown> = {
                ...proxyProtocolObj,
                mode: val,
              }
              if (val === 'disabled') {
                delete next.trusted_proxies
              }
              updateEntrypoint('proxy_protocol', cleanRecord(next))
            }}
          />
          {#if proxyProtocolMode !== 'disabled'}
            <ListInput
              schema={proxyProtocolProps.trusted_proxies}
              fieldKey="trusted_proxies"
              values={Array.isArray(proxyProtocolObj.trusted_proxies)
                ? proxyProtocolObj.trusted_proxies.map(String)
                : undefined}
              placeholder="10.0.0.0/8"
              onChange={(val) => {
                const next: Record<string, unknown> = {
                  ...proxyProtocolObj,
                  trusted_proxies: val,
                }
                updateEntrypoint('proxy_protocol', cleanRecord(next))
              }}
            />
          {/if}
        </div>

        {#if entrypointObj.support_proxy_protocol !== undefined}
          <div class="flex items-start justify-between gap-4 rounded-md border border-border/70 bg-muted/15 px-3 py-2.5">
            <div class="min-w-0 space-y-0.5">
              <div class="flex items-center gap-2 text-xs font-medium text-foreground">
                <span>{i18n.t('config.entrypoint.supportProxyProtocol')}</span>
                <Badge variant="warning" class="text-[10px]">
                  {i18n.t('config.deprecated')}
                </Badge>
              </div>
              <p class="text-xs text-muted-foreground">
                {i18n.t('config.entrypoint.supportProxyProtocolDesc')}
              </p>
            </div>
            <Switch
              checked={entrypointObj.support_proxy_protocol === true}
              ariaLabel={i18n.t('config.entrypoint.supportProxyProtocol')}
              onCheckedChange={(checked) =>
                updateEntrypoint('support_proxy_protocol', checked ? true : undefined)
              }
            />
          </div>
        {/if}

        <div class="rounded-md border-l-2 border-border/70 bg-muted/25 p-3.5">
          <MapInput
            schema={entrypointProps.access_log}
            fieldKey="access_log"
            value={isPlainRecord(entrypointObj.access_log) ? entrypointObj.access_log : undefined}
            onChange={(val) => updateEntrypoint('access_log', val)}
          />
        </div>

        <NamedListInput
          schema={schemas.MiddlewareComposeSchema.definitions?.MiddlewareComposeItem}
          fieldKey="middlewares"
          label={i18n.t('config.entrypoint.middlewares')}
          keyField="use"
          normalizeKey={middlewareUseToSnakeCase}
          items={Array.isArray(entrypointObj.middlewares)
            ? (entrypointObj.middlewares as Record<string, unknown>[])
            : undefined}
          addLabel={i18n.t('config.entrypoint.addMiddleware')}
          onChange={(val) => updateEntrypoint('middlewares', val)}
        />

        <div class="space-y-1.5">
          <div class="text-xs font-medium text-foreground">
            {i18n.t('config.entrypoint.notFoundRules')}
          </div>
          <p class="text-xs text-muted-foreground">
            {i18n.t('config.entrypoint.notFoundRulesDesc')}
          </p>
          <CodeMirrorEditor
            language="rules-block"
            value={isPlainRecord(entrypointObj.rules) &&
            typeof entrypointObj.rules.not_found === 'string'
              ? entrypointObj.rules.not_found
              : ''}
            placeholder={i18n.t('config.entrypoint.notFoundRulesPlaceholder')}
            minHeight="140px"
            maxHeight="300px"
            onChange={updateEntrypointNotFoundRule}
          />
        </div>
      </div>
    {:else if section.id === 'route-providers'}
      <div class="space-y-5">
        <ListInput
          schema={providersProps.include}
          fieldKey="include"
          values={Array.isArray(providersObj.include)
            ? providersObj.include.map(String)
            : undefined}
          placeholder="routes.yml"
          onChange={(val) => updateProviders('include', val)}
        />

        <ListInput
          schema={providersProps.agents}
          fieldKey="agents"
          values={Array.isArray(providersObj.agents) ? providersObj.agents.map(String) : undefined}
          placeholder="192.168.1.50:8890"
          onChange={(val) => updateProviders('agents', val)}
        />

        <MapInput
          schema={providersProps.docker}
          fieldKey="docker"
          value={isPlainRecord(providersObj.docker) ? providersObj.docker : undefined}
          keyPlaceholder="local"
          valuePlaceholder="unix:///var/run/docker.sock"
          onChange={(val) => updateProviders('docker', val)}
        />
      </div>
    {:else if section.id === 'proxmox'}
      <NamedListInput
        schema={providersProps.proxmox}
        fieldKey="proxmox"
        keyField="url"
        items={Array.isArray(providersObj.proxmox)
          ? (providersObj.proxmox as Record<string, unknown>[])
          : undefined}
        addLabel={i18n.t('config.proxmox.addProvider')}
        onChange={(val) => updateProviders('proxmox', val)}
      />
    {:else if section.id === 'maxmind'}
      <MapInput
        schema={schemas.MaxmindSchema}
        value={isPlainRecord(providersObj.maxmind) ? providersObj.maxmind : undefined}
        hideUnknown
        onChange={(val) => updateProviders('maxmind', val)}
      />
    {:else if section.id === 'notifications'}
      <NamedListInput
        schema={providersProps.notification}
        fieldKey="notification"
        keyField="provider"
        nameField="name"
        setUndefinedWhenEmpty
        items={Array.isArray(providersObj.notification)
          ? (providersObj.notification as Record<string, unknown>[])
          : undefined}
        addLabel={i18n.t('config.notifications.addProvider')}
        onChange={(val) => updateProviders('notification', val)}
      />
    {:else if section.id === 'match-domains'}
      <ListInput
        schema={cfgProps.match_domains}
        fieldKey="match_domains"
        values={Array.isArray(config.match_domains)
          ? config.match_domains.map(String)
          : undefined}
        placeholder="example.com"
        onChange={(val) => updateRoot('match_domains', val)}
      />
    {:else if section.id === 'default-values'}
      <MapInput
        schema={defaultsProps.healthcheck}
        fieldKey="healthcheck"
        value={isPlainRecord(defaultsObj.healthcheck) ? defaultsObj.healthcheck : undefined}
        hideUnknown
        onChange={(val) => updateDefaults('healthcheck', val)}
      />
    {/if}
  {/snippet}
</SectionedForm>
