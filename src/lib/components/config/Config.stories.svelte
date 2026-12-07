<script module lang="ts">
  import { defineMeta } from '@storybook/sveltekit'
  import type { ComponentProps } from 'svelte'
  import { expect, fn, screen, waitFor, within } from 'storybook/test'
  import type { CertInfo } from '@/lib/api'
  import { toast } from '@/lib/ui'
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
  import AutocertInfoView from './AutocertInfoView.svelte'
  import CertRenewDialogView from './CertRenewDialogView.svelte'
  import { CONFIG_SECTIONS, PROVIDER_SECTIONS, type LoadedConfigSchemas } from './config-helpers'
  import ConfigAddFileButton from './ConfigAddFileButton.svelte'
  import ConfigSidebar from './ConfigSidebar.svelte'
  import ConfigYmlEditor from './ConfigYmlEditor.svelte'
  import DiffReviewModal from './DiffReviewModal.svelte'
  import MiddlewareComposeEditor from './MiddlewareComposeEditor.svelte'
  import ProviderRoutesEditor from './ProviderRoutesEditor.svelte'
  import RouteEditForm from './RouteEditForm.svelte'
  import RouteEditFormDialogView from './RouteEditFormDialogView.svelte'

  const { Story } = defineMeta({
    title: 'Config/Editors & Review',
    tags: ['autodocs'],
  })

  type AutocertInfoArgs = ComponentProps<typeof AutocertInfoView>
  type CertRenewArgs = ComponentProps<typeof CertRenewDialogView>
  type RouteDialogArgs = ComponentProps<typeof RouteEditFormDialogView>
  type DiffArgs = ComponentProps<typeof DiffReviewModal>
  type AddFileArgs = ComponentProps<typeof ConfigAddFileButton>

  /** Dialog stories open by default, so docs render each one in its own frame. */
  const dialogDocs = { docs: { story: { inline: false, iframeHeight: 720 } } }

  const middlewareItemSchema = MiddlewareComposeSchema.definitions
    ?.MiddlewareComposeItem as unknown as JSONSchema

  // Autocert certificates. Expiry is relative to now so each badge tone stays stable.
  const nowSec = Math.floor(Date.now() / 1000)
  const daysFromNow = (days: number) => nowSec + days * 86_400

  const wildcardCert: CertInfo = {
    subject: '*.example.com',
    issuer: 'R11',
    not_before: daysFromNow(-16),
    not_after: daysFromNow(74),
    dns_names: ['*.example.com', 'example.com'],
    email_addresses: [],
  }

  const fleetCerts: CertInfo[] = [
    wildcardCert,
    {
      subject: '*.home.arpa',
      issuer: 'R10',
      not_before: daysFromNow(-69),
      not_after: daysFromNow(21),
      dns_names: ['*.home.arpa', 'home.arpa'],
      email_addresses: ['ops@example.com'],
    },
    {
      subject: 'media.example.net',
      issuer: 'E6',
      not_before: daysFromNow(-84),
      not_after: daysFromNow(6),
      dns_names: ['media.example.net', 'jellyfin.example.net', 'immich.example.net'],
      email_addresses: [],
    },
    {
      subject: 'legacy.example.org',
      issuer: 'R3',
      not_before: daysFromNow(-93),
      not_after: daysFromNow(-3),
      dns_names: ['legacy.example.org'],
      email_addresses: [],
    },
  ]
  // /cert/renew streams zerolog console lines (ANSI colored) from the server's memlogger.
  const dim = (t: string) => `\u001b[90m${t}\u001b[0m`
  const inf = `\u001b[32mINF\u001b[0m`
  const wrn = `\u001b[33mWRN\u001b[0m`
  const err = `\u001b[31mERR\u001b[0m`
  const renewStreaming = [
    `${dim('05-12 14:02')} ${inf} cert force renewal requested`,
    `${dim('05-12 14:02')} ${inf} force renewing cert by user request ${dim('provider=')}cloudflare`,
    `${dim('05-12 14:02')} ${inf} reused acme registration from private key`,
    `${dim('05-12 14:02')} ${inf} [*.example.com, example.com] acme: Obtaining bundled SAN certificate`,
    `${dim('05-12 14:02')} ${inf} [*.example.com] acme: use dns-01 solver`,
    `${dim('05-12 14:02')} ${inf} [*.example.com] acme: Preparing to solve DNS-01`,
    `${dim('05-12 14:03')} ${inf} acme: Waiting for DNS record propagation.`,
  ]
  const renewSucceeded = [
    ...renewStreaming,
    `${dim('05-12 14:03')} ${inf} [*.example.com] The server validated our request`,
    `${dim('05-12 14:03')} ${inf} [*.example.com, example.com] acme: Validations succeeded; requesting certificates`,
    `${dim('05-12 14:03')} ${inf} [*.example.com] Server responded with a certificate.`,
    `${dim('05-12 14:03')} ${inf} certificate expire on 2026-08-10 14:03`,
  ]
  const renewFailed = [
    ...renewStreaming.slice(0, 6),
    `${dim('05-12 14:04')} ${wrn} autocert: cert renew failed ${dim('error=')}"acme: error: 403 :: urn:ietf:params:acme:error:unauthorized :: Incorrect TXT record found at _acme-challenge.example.com"`,
    `${dim('05-12 14:04')} ${err} cert renew failed, fallback to obtain ${dim('error=')}"cloudflare: failed to find zone example.com.: zone could not be found"`,
  ]
  const renewHandlers = { onRetry: fn() }

  // Provider routes file (routes.yml)
  const providerRoutes: Record<string, unknown> = {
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
  }

  const grafanaRoute: Record<string, unknown> = {
    scheme: 'http',
    host: '10.0.1.14',
    port: 3000,
    no_tls_verify: false,
    healthcheck: { interval: '5s', timeout: '3s', path: '/api/health' },
    homepage: { name: 'Grafana', category: 'Monitoring', description: 'Cluster telemetry' },
  }

  const routeDialogHandlers = {
    onAliasChange: fn(),
    onRouteChange: fn(),
    onApply: fn(),
  }

  // /route/validate replies with { error } holding a serialized gperr tree.
  const routeValidateError = {
    subjects: ['grafana'],
    err: {
      err: 'validation error',
      extras: [
        { subjects: ['port'], err: 'invalid port "30000a": strconv.Atoi: parsing "30000a": invalid syntax' },
        { subjects: ['healthcheck', 'interval'], err: 'time: unknown unit "x" in duration "5x"' },
      ],
    },
  }

  // DiffReviewModal: config.yml before and after edits
  const diffOriginal = {
    autocert: { provider: 'local', domains: ['*.local'] },
    acl: { default: 'allow', allow_local: true, log: { path: '/app/logs/acl.log' } },
    match_domains: ['home.arpa'],
  }
  const diffParsed = {
    autocert: { provider: 'cloudflare', domains: ['*.example.com', 'example.com'] },
    acl: { default: 'deny', allow_local: true },
    match_domains: ['home.arpa', 'example.com'],
    entrypoint: { middlewares: [{ use: 'cloudflare_real_ip' }] },
  }
  const diffChangedPaths = [
    'autocert.provider',
    'autocert.domains',
    'acl.default',
    'acl.log',
    'match_domains',
    'entrypoint',
  ]
  const diffBaseArgs = {
    open: true,
    filename: 'config.yml',
    originalObject: diffOriginal,
    parsedObject: diffParsed,
    onSave: fn(),
  }

  const configFiles = {
    config: ['config.yml'],
    provider: ['homelab.yml', 'media.yml'],
    middleware: ['security.yml'],
  }
  const addFileArgTypes = {
    newFileType: { control: 'inline-radio', options: ['provider', 'middleware'] },
  } as const
</script>

<script lang="ts">
  let activeSection = $state('autocert')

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
  let emptyComposeVal = $state<Record<string, unknown>>({})

  let listRoutes = $state<Record<string, unknown>>(structuredClone(providerRoutes))
  let listSection = $state('route-list')
  let newRouteRoutes = $state<Record<string, unknown>>(structuredClone(providerRoutes))
  let newRouteSection = $state('new-route')
  let emptyRoutes = $state<Record<string, unknown>>({})
  let emptySection = $state('route-list')

  let routeAlias = $state('grafana')
  let routeDraft = $state<Record<string, unknown>>(structuredClone(grafanaRoute))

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

<!-- AutocertInfoView: certificate panel shown on the Autocert section of config.yml -->

{#snippet autocertInfo(args: AutocertInfoArgs)}
  <div class="max-w-2xl">
    <AutocertInfoView {...args} />
  </div>
{/snippet}

<Story
  name="Autocert Info / Loading"
  args={{ certs: [], loading: true, onRenew: fn() }}
  template={autocertInfo}
/>

<Story
  name="Autocert Info / Load Failed"
  args={{
    certs: [],
    errorMessage: 'failed to get cert info: open /app/certs/cert.crt: permission denied',
    onRenew: fn(),
  }}
  template={autocertInfo}
/>

<Story
  name="Autocert Info / No Certificates"
  args={{ certs: [], onRenew: fn() }}
  template={autocertInfo}
/>

<Story
  name="Autocert Info / One Certificate"
  args={{ certs: [wildcardCert], expanded: ['cert-0'], onRenew: fn() }}
  template={autocertInfo}
/>

<Story
  name="Autocert Info / Expiring and Expired"
  args={{
    certs: fleetCerts,
    expanded: ['cert-1', 'cert-2', 'cert-3'],
    onRenew: fn(),
  }}
  template={autocertInfo}
/>

<!-- CertRenewDialogView: live output of /cert/renew -->

{#snippet certRenew(args: CertRenewArgs)}
  <div class="min-h-[640px]">
    <CertRenewDialogView {...args} />
  </div>
{/snippet}

<Story
  name="Cert Renew / Waiting for Output"
  args={{ open: true, status: 'running', lines: [], ...renewHandlers }}
  argTypes={{ status: { control: 'inline-radio', options: ['idle', 'running', 'done', 'error'] } }}
  parameters={dialogDocs}
  template={certRenew}
/>

<Story
  name="Cert Renew / Streaming Log"
  args={{ open: true, status: 'running', lines: renewStreaming, ...renewHandlers }}
  argTypes={{ status: { control: 'inline-radio', options: ['idle', 'running', 'done', 'error'] } }}
  parameters={dialogDocs}
  template={certRenew}
/>

<Story
  name="Cert Renew / Succeeded"
  args={{ open: true, status: 'done', lines: renewSucceeded, ...renewHandlers }}
  argTypes={{ status: { control: 'inline-radio', options: ['idle', 'running', 'done', 'error'] } }}
  parameters={dialogDocs}
  template={certRenew}
/>

<Story
  name="Cert Renew / Failed"
  args={{ open: true, status: 'error', lines: renewFailed, ...renewHandlers }}
  play={async () => {
    await expect(await screen.findByText(/Incorrect TXT record/)).toBeVisible()
  }}
  argTypes={{ status: { control: 'inline-radio', options: ['idle', 'running', 'done', 'error'] } }}
  parameters={dialogDocs}
  template={certRenew}
/>

<!-- RouteEditFormDialogView: editing an existing route from the provider route list -->

{#snippet routeDialog(args: RouteDialogArgs)}
  <div class="min-h-[820px]">
    <RouteEditFormDialogView {...args} />
  </div>
{/snippet}

<Story
  name="Route Edit Dialog / Validating"
  args={{
    open: true,
    initialAlias: 'grafana',
    alias: 'grafana',
    route: grafanaRoute,
    existingAliases: ['immich', 'postgres_stream'],
    validateState: 'idle',
    middlewareItemSchema,
    ...routeDialogHandlers,
  }}
  argTypes={{
    validateState: { control: 'inline-radio', options: ['idle', 'valid', 'error'] },
    mobileView: { control: 'inline-radio', options: ['form', 'preview'] },
  }}
  parameters={{ docs: { story: { inline: false, iframeHeight: 860 } } }}
  template={routeDialog}
/>

<Story
  name="Route Edit Dialog / Valid"
  args={{
    open: true,
    initialAlias: 'grafana',
    alias: 'grafana',
    route: grafanaRoute,
    existingAliases: ['immich', 'postgres_stream'],
    validateState: 'valid',
    middlewareItemSchema,
    ...routeDialogHandlers,
  }}
  argTypes={{
    validateState: { control: 'inline-radio', options: ['idle', 'valid', 'error'] },
    mobileView: { control: 'inline-radio', options: ['form', 'preview'] },
  }}
  parameters={{ docs: { story: { inline: false, iframeHeight: 860 } } }}
  template={routeDialog}
/>

<Story
  name="Route Edit Dialog / Validation Error"
  args={{
    open: true,
    initialAlias: 'grafana',
    alias: 'grafana',
    route: { ...grafanaRoute, port: '30000a', healthcheck: { interval: '5x', timeout: '3s' } },
    existingAliases: ['immich', 'postgres_stream'],
    validateState: 'error',
    validateError: routeValidateError,
    middlewareItemSchema,
    ...routeDialogHandlers,
  }}
  play={async () => {
    await expect(await screen.findByText(/invalid port "30000a"/)).toBeVisible()
  }}
  argTypes={{
    validateState: { control: 'inline-radio', options: ['idle', 'valid', 'error'] },
    mobileView: { control: 'inline-radio', options: ['form', 'preview'] },
  }}
  parameters={{ docs: { story: { inline: false, iframeHeight: 860 } } }}
  template={routeDialog}
/>

<Story
  name="Route Edit Dialog / Duplicate Alias"
  args={{
    open: true,
    initialAlias: 'grafana',
    alias: 'immich',
    route: grafanaRoute,
    existingAliases: ['immich', 'postgres_stream'],
    validateState: 'valid',
    middlewareItemSchema,
    ...routeDialogHandlers,
  }}
  play={async () => {
    await expect(await screen.findByText('Route "immich" already exists.')).toBeVisible()
    await expect(screen.getByRole('button', { name: 'Apply Changes' })).toBeDisabled()
  }}
  argTypes={{
    validateState: { control: 'inline-radio', options: ['idle', 'valid', 'error'] },
    mobileView: { control: 'inline-radio', options: ['form', 'preview'] },
  }}
  parameters={{ docs: { story: { inline: false, iframeHeight: 860 } } }}
  template={routeDialog}
/>

<!-- DiffReviewModal: review before saving a config file -->

{#snippet diffModal(args: DiffArgs)}
  <div class="min-h-[720px]">
    <DiffReviewModal {...args} />
  </div>
{/snippet}

<Story
  name="Diff Review / Added, Modified and Removed"
  args={{ ...diffBaseArgs, changedPaths: diffChangedPaths, saving: false }}
  parameters={dialogDocs}
  template={diffModal}
/>

<Story
  name="Diff Review / Saving"
  args={{ ...diffBaseArgs, changedPaths: diffChangedPaths, saving: true }}
  parameters={dialogDocs}
  template={diffModal}
/>

<Story
  name="Diff Review / No Changes"
  args={{ ...diffBaseArgs, parsedObject: diffOriginal, changedPaths: [] }}
  parameters={dialogDocs}
  template={diffModal}
/>

<!-- ConfigAddFileButton: sidebar "+" popover for creating provider or middleware files -->

{#snippet addFile(args: AddFileArgs)}
  <div class="flex min-h-[260px] justify-end p-2">
    <ConfigAddFileButton {...args} />
  </div>
{/snippet}

<Story
  name="Add File / Closed"
  args={{ files: configFiles, onCreateFile: fn() }}
  argTypes={addFileArgTypes}
  template={addFile}
/>

<Story
  name="Add File / New Provider File"
  args={{
    files: configFiles,
    open: true,
    newFileType: 'provider',
    newFileName: 'nas-services',
    onCreateFile: fn(),
  }}
  argTypes={addFileArgTypes}
  template={addFile}
/>

<Story
  name="Add File / Invalid Name"
  args={{
    files: configFiles,
    open: true,
    newFileType: 'provider',
    newFileName: 'nas services!',
    onCreateFile: fn(),
  }}
  argTypes={addFileArgTypes}
  template={addFile}
/>

<Story
  name="Add File / Duplicate Middleware File"
  args={{
    files: configFiles,
    open: true,
    newFileType: 'middleware',
    newFileName: 'security',
    onCreateFile: fn(),
  }}
  argTypes={addFileArgTypes}
  template={addFile}
/>

<!-- Editors that own their draft state; each story keeps its own copy so edits stay local. -->

<Story name="Config Sidebar / config.yml with Unsaved Changes">
  <div class="h-[560px] w-72 overflow-hidden rounded-lg border bg-card">
    <ConfigSidebar
      activeFile={{ type: 'config', filename: 'config.yml' }}
      files={configFiles}
      sections={CONFIG_SECTIONS}
      {activeSection}
      changedPaths={['autocert.domains', 'match_domains']}
      isDirty={true}
      onSelectSection={(id) => (activeSection = id)}
      onSelectFile={(type, filename) => toast(`Opened ${type}/${filename}`)}
    />
  </div>
</Story>

<Story name="Config Sidebar / New Provider File">
  <div class="h-[560px] w-72 overflow-hidden rounded-lg border bg-card">
    <ConfigSidebar
      activeFile={{ type: 'provider', filename: 'nas-services.yml', isNewFile: true }}
      files={{ ...configFiles, provider: [...configFiles.provider, 'nas-services.yml'] }}
      sections={PROVIDER_SECTIONS}
      activeSection="route-list"
      changedPaths={[]}
      isDirty={true}
      onSelectSection={fn()}
      onSelectFile={fn()}
    />
  </div>
</Story>

<Story name="Autocert Config Form / Cloudflare DNS-01">
  <div class="max-w-2xl rounded-lg border bg-card p-5">
    <AutocertConfigForm
      autocertSchema={AutocertSchema as unknown as JSONSchema}
      value={autocertVal}
      onChange={(next) => (autocertVal = next)}
    />
  </div>
</Story>

<Story name="Middleware Compose / Two Chains">
  <div class="max-w-3xl rounded-lg border bg-card p-5">
    <MiddlewareComposeEditor
      compose={composeVal}
      {middlewareItemSchema}
      onChange={(next) => (composeVal = next)}
    />
  </div>
</Story>

<Story name="Middleware Compose / Empty File">
  <div class="max-w-3xl rounded-lg border bg-card p-5">
    <MiddlewareComposeEditor
      compose={emptyComposeVal}
      {middlewareItemSchema}
      onChange={(next) => (emptyComposeVal = next)}
    />
  </div>
</Story>

<Story name="Provider Routes / Route List">
  <div class="max-w-4xl rounded-lg border bg-card p-5">
    <ProviderRoutesEditor
      routes={listRoutes}
      activeSection={listSection}
      {middlewareItemSchema}
      onChange={(next) => (listRoutes = next)}
      onSwitchSection={(sec) => (listSection = sec)}
    />
  </div>
</Story>

<Story name="Provider Routes / Empty Provider">
  <div class="max-w-4xl rounded-lg border bg-card p-5">
    <ProviderRoutesEditor
      routes={emptyRoutes}
      activeSection={emptySection}
      {middlewareItemSchema}
      onChange={(next) => (emptyRoutes = next)}
      onSwitchSection={(sec) => (emptySection = sec)}
    />
  </div>
</Story>

<!-- Same container the config page uses for new-route: fixed height, flex column. Header and
     actions stay pinned; only the form body scrolls. -->
<Story
  name="Provider Routes / New Route in Fixed-Height Pane"
  play={async ({ canvasElement }) => {
    const pane = canvasElement.querySelector<HTMLElement>('[data-story-pane]')!
    const addButton = within(pane).getByRole('button', { name: /Add Route/ })
    const body = pane.querySelector<HTMLElement>(':scope > div > .flex-1.overflow-y-auto')!
    // The form body scrolls inside the pane; the pane itself and its header do not.
    await waitFor(() => expect(body.scrollHeight).toBeGreaterThan(body.clientHeight))
    await expect(pane.scrollHeight).toBeLessThanOrEqual(pane.clientHeight + 1)
    body.scrollTop = body.scrollHeight
    await expect(addButton.getBoundingClientRect().top).toBeGreaterThanOrEqual(
      pane.getBoundingClientRect().top
    )
  }}
>
  <div data-story-pane class="flex h-[560px] max-w-4xl flex-col rounded-lg border bg-card p-5">
    <ProviderRoutesEditor
      routes={newRouteRoutes}
      activeSection={newRouteSection}
      {middlewareItemSchema}
      onChange={(next) => (newRouteRoutes = next)}
      onSwitchSection={(sec) => (newRouteSection = sec)}
    />
  </div>
</Story>

<Story name="Route Edit Form / HTTP Route">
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

<Story name="Config YAML Editor / Autocert Section">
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
