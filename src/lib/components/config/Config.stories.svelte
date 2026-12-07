<script module lang="ts">
  import { defineMeta } from '@storybook/sveltekit'
  import { Button, toast } from '@/lib/ui'
  import {
    ACLSchema,
    AutocertSchema,
    ConfigSchema,
    MaxmindSchema,
    MiddlewareComposeSchema,
    RoutesSchema,
  } from '@/types/godoxy'
  import type { JSONSchema } from '@/types/schema'
  import AutocertConfigForm from './AutocertConfigForm.svelte'
  import { CONFIG_SECTIONS, type LoadedConfigSchemas } from './config-helpers'
  import ConfigAddFileButton from './ConfigAddFileButton.svelte'
  import ConfigSidebar from './ConfigSidebar.svelte'
  import ConfigYmlEditor from './ConfigYmlEditor.svelte'
  import DiffReviewModal from './DiffReviewModal.svelte'
  import MiddlewareComposeEditor from './MiddlewareComposeEditor.svelte'
  import ProviderRoutesEditor from './ProviderRoutesEditor.svelte'
  import RouteEditForm from './RouteEditForm.svelte'

  const { Story } = defineMeta({
    title: 'Config/Editors & Review',
    tags: ['autodocs'],
  })
</script>

<script lang="ts">
  let activeSection = $state('autocert')
  let diffOpen = $state(false)
  const middlewareItemSchema = MiddlewareComposeSchema.definitions
    ?.MiddlewareComposeItem as unknown as JSONSchema

  let autocertVal = $state<Record<string, unknown> | undefined>({
    provider: 'cloudflare',
    email: 'ops@example.com',
    domains: ['*.example.com'],
    options: { auth_token: 'cf-secret-token' },
  })

  let composeVal = $state<Record<string, unknown>>({
    secure_headers: [
      { use: 'modify_response', set_headers: { 'X-Frame-Options': 'DENY' } },
      { use: 'cidr_whitelist', allow: ['10.0.0.0/8', '192.168.0.0/16'] },
    ],
    cloudflare_edge: [{ use: 'cloudflare_real_ip' }],
  })

  let providerRoutes = $state<Record<string, unknown>>({
    grafana: {
      scheme: 'http',
      host: '10.0.1.14',
      port: 3000,
      homepage: { name: 'Grafana', category: 'Monitoring' },
      healthcheck: { interval: '5s', timeout: '3s', path: '/api/health' },
    },
    immich: {
      scheme: 'http',
      host: '10.0.1.22',
      port: 2283,
      homepage: { name: 'Immich', category: 'Media' },
    },
    postgres_stream: {
      scheme: 'tcp',
      host: '10.0.1.40',
      port: '5432:5432',
    },
  })
  let providerSection = $state('route-list')

  let routeAlias = $state('grafana')
  let routeDraft = $state<Record<string, unknown>>({
    scheme: 'http',
    host: '10.0.1.14',
    port: 3000,
    no_tls_verify: false,
    healthcheck: { interval: '5s', timeout: '3s', path: '/api/health' },
    homepage: { name: 'Grafana', category: 'Monitoring', description: 'Cluster telemetry' },
  })

  const configSchemas: LoadedConfigSchemas = {
    ACLSchema: ACLSchema as unknown as JSONSchema,
    AutocertSchema: AutocertSchema as unknown as JSONSchema,
    ConfigSchema: ConfigSchema as unknown as JSONSchema,
    MaxmindSchema: MaxmindSchema as unknown as JSONSchema,
    MiddlewareComposeSchema: MiddlewareComposeSchema as unknown as JSONSchema,
    RoutesSchema: RoutesSchema as unknown as JSONSchema,
  }

  let configDraft = $state<Record<string, unknown>>({
    autocert: {
      provider: 'cloudflare',
      email: 'ops@example.com',
      domains: ['*.example.com'],
      options: { auth_token: 'cf-secret-token' },
    },
    acl: { default: 'allow', allow_local: true },
    entrypoint: {
      middlewares: [{ use: 'modify_response', set_headers: { 'X-Frame-Options': 'DENY' } }],
    },
    providers: { include: ['homelab.yml', 'media.yml'] },
    match_domains: ['home.arpa', 'example.com'],
  })
</script>

<Story name="ConfigSidebar">
  <div class="h-[560px] w-72 overflow-hidden rounded-lg border bg-card">
    <ConfigSidebar
      activeFile={{ type: 'config', filename: 'config.yml' }}
      files={{
        config: ['config.yml'],
        provider: ['homelab.yml', 'media.yml'],
        middleware: ['security.yml'],
      }}
      sections={CONFIG_SECTIONS}
      {activeSection}
      changedPaths={['autocert.domains', 'match_domains']}
      isDirty={true}
      onSelectSection={(id) => (activeSection = id)}
      onSelectFile={(type, filename) => toast(`Opened ${type}/${filename}`)}
    />
  </div>
</Story>

<Story name="ConfigAddFileButton">
  <div class="flex justify-end p-2">
    <ConfigAddFileButton
      files={{
        config: ['config.yml'],
        provider: ['homelab.yml', 'media.yml'],
        middleware: ['security.yml'],
      }}
      onCreateFile={(type, filename) => toast(`Created ${type}/${filename}`)}
    />
  </div>
</Story>

<Story name="DiffReviewModal">
  <div>
    <Button variant="outline" onclick={() => (diffOpen = true)}>Open Diff Review Modal</Button>
    <DiffReviewModal
      bind:open={diffOpen}
      filename="config.yml"
      originalObject={{
        autocert: { provider: 'local', domains: ['*.local'] },
        match_domains: ['home.arpa'],
      }}
      parsedObject={{
        autocert: { provider: 'cloudflare', domains: ['*.example.com'] },
        match_domains: ['home.arpa', 'example.com'],
      }}
      changedPaths={['autocert.provider', 'autocert.domains', 'match_domains']}
      onSave={() => {
        diffOpen = false
        toast.success('Applied changes')
      }}
    />
  </div>
</Story>

<Story name="AutocertConfigForm">
  <div class="max-w-2xl rounded-lg border bg-card p-5">
    <AutocertConfigForm
      autocertSchema={AutocertSchema as unknown as JSONSchema}
      value={autocertVal}
      onChange={(next) => (autocertVal = next)}
    />
  </div>
</Story>

<Story name="MiddlewareComposeEditor">
  <div class="max-w-3xl rounded-lg border bg-card p-5">
    <MiddlewareComposeEditor
      compose={composeVal}
      {middlewareItemSchema}
      onChange={(next) => (composeVal = next)}
    />
  </div>
</Story>

<Story name="ProviderRoutesEditor">
  <div class="max-w-4xl rounded-lg border bg-card p-5">
    <ProviderRoutesEditor
      routes={providerRoutes}
      activeSection={providerSection}
      {middlewareItemSchema}
      onChange={(next) => (providerRoutes = next)}
      onSwitchSection={(sec) => (providerSection = sec)}
    />
  </div>
</Story>

<Story name="RouteEditForm">
  <div class="max-w-3xl rounded-lg border bg-card p-5">
    <RouteEditForm
      alias={routeAlias}
      route={routeDraft}
      {middlewareItemSchema}
      onAliasChange={(next) => (routeAlias = next)}
      onChange={(next) => (routeDraft = next)}
    />
  </div>
</Story>

<Story name="ConfigYmlEditor">
  <div class="max-w-4xl">
    <ConfigYmlEditor
      config={configDraft}
      schemas={configSchemas}
      changedPaths={['autocert.domains', 'match_domains']}
      bind:activeSection
      onChange={(next) => (configDraft = next)}
    />
  </div>
</Story>
