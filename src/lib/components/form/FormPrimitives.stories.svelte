<script module lang="ts">
  import { defineMeta } from '@storybook/sveltekit'
  import { fn } from 'storybook/test'
  import FieldInput from './FieldInput.svelte'
  import ListInput from './ListInput.svelte'
  import MapInput from './MapInput.svelte'
  import NamedListInput from './NamedListInput.svelte'
  import SectionedForm from './SectionedForm.svelte'

  const { Story } = defineMeta({
    title: 'Form/Schema Form Primitives',
    tags: ['autodocs'],
  })
</script>

<script lang="ts">
  import type { JSONSchema } from '@/types/schema'

  let host = $state<unknown>('10.0.1.14')
  let port = $state<unknown>(3000)
  let noTlsVerify = $state<unknown>(false)
  let scheme = $state<unknown>('https')
  let apiToken = $state<unknown>('cf-dns-token-12345')

  let domains = $state<string[] | undefined>(['*.home.arpa', 'example.com'])
  let headers = $state<Record<string, unknown> | undefined>({
    'X-Forwarded-Proto': 'https',
    'X-Frame-Options': 'SAMEORIGIN',
  })

  let notifications = $state<Record<string, unknown>[] | undefined>([
    { provider: 'discord', name: 'Ops Alerts', url: 'https://discord.com/api/webhooks/123' },
    { provider: 'ntfy', name: 'Phone Push', url: 'https://ntfy.sh/godoxy-alerts', topic: 'ops' },
  ])

  let activeSection = $state('general')

  const notifSchema: JSONSchema = {
    type: 'array',
    items: {
      oneOf: [
        {
          type: 'object',
          properties: {
            provider: { const: 'discord' },
            name: { type: 'string', title: 'Name' },
            url: { type: 'string', title: 'Webhook URL' },
          },
          required: ['provider', 'url'],
        },
        {
          type: 'object',
          properties: {
            provider: { const: 'ntfy' },
            name: { type: 'string', title: 'Name' },
            url: { type: 'string', title: 'Server URL' },
            topic: { type: 'string', title: 'Topic' },
          },
          required: ['provider', 'url', 'topic'],
        },
      ],
    },
  }
</script>

<Story name="Field Input / Each Input Type">
  <div class="grid max-w-2xl gap-4 sm:grid-cols-2">
    <FieldInput
      label="Upstream Host"
      description="IP address or hostname of the target service."
      schema={{ type: 'string', examples: ['127.0.0.1'] }}
      value={host}
      required
      onChange={(v) => (host = v)}
    />
    <FieldInput
      label="Port"
      description="TCP port number."
      schema={{ type: 'integer', default: 80 }}
      value={port}
      onChange={(v) => (port = v)}
    />
    <FieldInput
      label="Scheme"
      schema={{ type: 'string', enum: ['http', 'https', 'h2c'], default: 'http' }}
      value={scheme}
      onChange={(v) => (scheme = v)}
    />
    <FieldInput
      fieldKey="api_token"
      label="Cloudflare API Token"
      schema={{ type: 'string' }}
      value={apiToken}
      sensitive
      onChange={(v) => (apiToken = v)}
    />
    <div class="sm:col-span-2">
      <FieldInput
        label="Skip TLS Verification"
        description="Disable certificate validation for self-signed upstreams."
        schema={{ type: 'boolean', default: false }}
        value={noTlsVerify}
        onChange={(v) => (noTlsVerify = v)}
      />
    </div>
  </div>
</Story>

<Story name="List and Map / Populated">
  <div class="max-w-2xl space-y-6">
    <ListInput
      label="Match Domains"
      description="Base domains stripped when matching subdomain aliases."
      values={domains}
      placeholder="e.g. lab.internal"
      onChange={(next) => (domains = next)}
    />
    <MapInput
      label="Custom Response Headers"
      description="Key-value headers injected on every proxied response."
      value={headers}
      keyPlaceholder="Header-Name"
      valuePlaceholder="Value"
      onChange={(next) => (headers = next)}
    />
  </div>
</Story>

<Story name="Named List / Union Providers">
  <div class="max-w-2xl">
    <NamedListInput
      label="Notification Providers"
      description="Send alerts on route downtime or certificate renewal."
      schema={notifSchema}
      keyField="provider"
      nameField="name"
      items={notifications}
      onChange={(next) => (notifications = next)}
    />
  </div>
</Story>

<Story name="Sectioned Form / Left Nav with Dirty Section">
  <div class="max-w-3xl rounded-lg border bg-card p-4">
    <SectionedForm
      bind:activeSection
      sections={[
        { id: 'general', label: 'General', description: 'Core listener settings' },
        { id: 'autocert', label: 'Autocert', description: 'ACME TLS automation', dirty: true },
        { id: 'acl', label: 'Access Control', description: 'IP and country rules' },
      ]}
    >
      {#snippet sectionContent(section)}
        <div class="rounded-md border bg-background p-4 text-sm text-muted-foreground">
          Active section fields for <span class="font-medium text-foreground">{section.label}</span>
          — {section.description}.
        </div>
      {/snippet}
    </SectionedForm>
  </div>
</Story>

<Story name="Field Input / Disabled and Unset">
  <div class="grid max-w-2xl gap-4 sm:grid-cols-2">
    <FieldInput
      label="Upstream Host"
      description="Locked by the Docker provider label."
      schema={{ type: 'string' }}
      value="10.0.1.14"
      disabled
      onChange={fn()}
    />
    <FieldInput
      label="Scheme"
      description="Not set: the default from the schema applies."
      schema={{ type: 'string', enum: ['http', 'https', 'h2c'], default: 'http' }}
      value={undefined}
      onChange={fn()}
    />
    <FieldInput
      label="Port"
      description="Required field left empty."
      schema={{ type: 'integer' }}
      value={undefined}
      required
      onChange={fn()}
    />
    <FieldInput
      label="Skip TLS Verification"
      schema={{ type: 'boolean', default: false }}
      value={true}
      disabled
      onChange={fn()}
    />
  </div>
</Story>

<Story name="List and Map / Empty">
  <div class="max-w-2xl space-y-6">
    <ListInput
      label="Match Domains"
      description="Base domains stripped when matching subdomain aliases."
      values={undefined}
      placeholder="e.g. lab.internal"
      emptyText="No match domains configured."
      onChange={fn()}
    />
    <MapInput
      label="Custom Response Headers"
      description="Key-value headers injected on every proxied response."
      value={undefined}
      keyPlaceholder="Header-Name"
      valuePlaceholder="Value"
      onChange={fn()}
    />
  </div>
</Story>

<Story name="List and Map / Disabled">
  <div class="max-w-2xl space-y-6">
    <ListInput
      label="Match Domains"
      values={['*.home.arpa', 'example.com']}
      disabled
      onChange={fn()}
    />
    <MapInput
      label="Custom Response Headers"
      value={{ 'X-Forwarded-Proto': 'https', 'X-Frame-Options': 'SAMEORIGIN' }}
      disabled
      onChange={fn()}
    />
  </div>
</Story>

<Story name="Named List / Empty">
  <div class="max-w-2xl">
    <NamedListInput
      label="Notification Providers"
      description="Send alerts on route downtime or certificate renewal."
      schema={notifSchema}
      keyField="provider"
      nameField="name"
      items={undefined}
      onChange={fn()}
    />
  </div>
</Story>

<Story name="Sectioned Form / Top Nav">
  <div class="max-w-3xl rounded-lg border bg-card p-4">
    <SectionedForm
      activeSection="acl"
      navPosition="top"
      sections={[
        { id: 'general', label: 'General', description: 'Core listener settings' },
        {
          id: 'autocert',
          label: 'Autocert',
          description: 'ACME TLS automation',
          badge: '2 errors',
          badgeVariant: 'destructive',
        },
        { id: 'acl', label: 'Access Control', description: 'IP and country rules', dirty: true },
      ]}
    >
      {#snippet sectionContent(section)}
        <div class="rounded-md border bg-background p-4 text-sm text-muted-foreground">
          Fields for <span class="font-medium text-foreground">{section.label}</span>:
          {section.description}.
        </div>
      {/snippet}
    </SectionedForm>
  </div>
</Story>
