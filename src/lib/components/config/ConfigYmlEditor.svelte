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
  import { Badge, RadioGroup, Switch, type RadioOption } from '@/lib/ui'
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

        <div class="rounded-md border border-border bg-muted/20 p-3.5">
          <MapInput
            schema={aclProps.notify}
            fieldKey="notify"
            value={isPlainRecord(aclObj.notify) ? aclObj.notify : undefined}
            onChange={(val) => updateAcl('notify', val)}
          />
        </div>

        <div class="rounded-md border border-border bg-muted/20 p-3.5">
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
        <FieldInput
          schema={entrypointProps.inbound_mtls_profile}
          fieldKey="inbound_mtls_profile"
          value={entrypointObj.inbound_mtls_profile}
          onChange={(val) => updateEntrypoint('inbound_mtls_profile', val)}
        />

        <FieldInput
          schema={entrypointProps.strict_sni}
          fieldKey="strict_sni"
          value={entrypointObj.strict_sni}
          onChange={(val) => updateEntrypoint('strict_sni', val)}
        />

        <div class="rounded-md border border-border bg-muted/20 p-3.5">
          <MapInput
            schema={entrypointProps.proxy_protocol}
            fieldKey="proxy_protocol"
            value={isPlainRecord(entrypointObj.proxy_protocol)
              ? entrypointObj.proxy_protocol
              : undefined}
            onChange={(val) => updateEntrypoint('proxy_protocol', val)}
          />
        </div>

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

        <div class="rounded-md border border-border bg-muted/20 p-3.5">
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
