<script module lang="ts">
  import { defineMeta } from '@storybook/sveltekit'
  import { expect, screen, userEvent, within } from 'storybook/test'
  import Checkbox from './Checkbox.svelte'
  import Combobox from './Combobox.svelte'
  import RadioGroup from './RadioGroup.svelte'
  import Select from './Select.svelte'
  import Switch from './Switch.svelte'

  const { Story } = defineMeta({
    title: 'UI/Form Controls',
    tags: ['autodocs'],
  })
</script>

<script lang="ts">
  let checked = $state(true)
  let indeterminate = $state(true)
  let enabled = $state(true)
  let scheme = $state('https')
  let provider = $state('cloudflare')
  let middleware = $state('cidr_whitelist')

  const schemeOptions = [
    { value: 'http', label: 'HTTP', description: 'Plaintext upstream connection' },
    { value: 'https', label: 'HTTPS', description: 'Encrypted TLS upstream connection' },
    { value: 'h2c', label: 'H2C', description: 'HTTP/2 cleartext for gRPC backends' },
  ]

  const providerOptions = [
    { value: 'local', label: 'Local (Self-signed)' },
    { value: 'cloudflare', label: 'Cloudflare DNS-01' },
    { value: 'route53', label: 'AWS Route 53' },
    { value: 'duckdns', label: 'DuckDNS' },
    { value: 'porkbun', label: 'Porkbun', disabled: true },
  ]

  const middlewareOptions = [
    { value: 'cidr_whitelist', label: 'CIDR Whitelist' },
    { value: 'cloudflare_real_ip', label: 'Cloudflare Real IP' },
    { value: 'modify_request', label: 'Modify Request' },
    { value: 'modify_response', label: 'Modify Response' },
    { value: 'redirect_http', label: 'Redirect HTTP -> HTTPS' },
    { value: 'error_page', label: 'Custom Error Page' },
  ]
</script>

<Story name="Checkbox & Switch">
  <div class="max-w-md space-y-5">
    <div class="space-y-3">
      <div class="flex items-center gap-2.5">
        <Checkbox id="cb-1" bind:checked />
        <label class="text-sm" for="cb-1">
          Verify upstream TLS certificate ({checked ? 'on' : 'off'})
        </label>
      </div>
      <div class="flex items-center gap-2.5">
        <Checkbox id="cb-2" bind:indeterminate />
        <label class="text-sm" for="cb-2">Partial selection (indeterminate)</label>
      </div>
      <div class="flex items-center gap-2.5">
        <Checkbox id="cb-3" checked={false} disabled />
        <label class="text-sm text-muted-foreground" for="cb-3">Disabled option</label>
      </div>
    </div>

    <div class="space-y-3 border-t pt-4">
      <div class="flex items-center justify-between">
        <div>
          <div class="text-sm font-medium">Idlewatcher</div>
          <div class="text-xs text-muted-foreground">Auto-sleep container when idle</div>
        </div>
        <Switch bind:checked={enabled} ariaLabel="Toggle Idlewatcher" />
      </div>
      <div class="flex items-center justify-between opacity-60">
        <div class="text-sm font-medium">Locked policy</div>
        <Switch checked={true} disabled ariaLabel="Locked policy" />
      </div>
    </div>
  </div>
</Story>

<Story name="RadioGroup">
  <div class="max-w-md space-y-6">
    <RadioGroup bind:value={scheme} options={schemeOptions} />
    <div class="border-t pt-4">
      <RadioGroup
        bind:value={scheme}
        orientation="horizontal"
        options={[
          { value: 'http', label: 'HTTP' },
          { value: 'https', label: 'HTTPS' },
          { value: 'h2c', label: 'H2C' },
        ]}
      />
    </div>
  </div>
</Story>

<Story name="Select & Combobox">
  <div class="max-w-sm space-y-5">
    <div class="space-y-1.5">
      <span class="text-xs font-medium text-muted-foreground">DNS Provider (Select)</span>
      <Select bind:value={provider} options={providerOptions} placeholder="Choose provider" />
    </div>
    <div class="space-y-1.5">
      <span class="text-xs font-medium text-muted-foreground">
        Middleware (Searchable Combobox)
      </span>
      <Combobox
        bind:value={middleware}
        options={middlewareOptions}
        placeholder="Search middleware..."
      />
    </div>
  </div>
</Story>

<Story name="RadioGroup / Disabled Option and Group">
  <div class="max-w-md space-y-6">
    <RadioGroup
      value="cloudflare"
      options={[
        { value: 'cloudflare', label: 'Cloudflare', description: 'DNS-01 via API token' },
        { value: 'route53', label: 'AWS Route 53', description: 'DNS-01 via IAM credentials' },
        { value: 'porkbun', label: 'Porkbun', description: 'Not available in this build', disabled: true },
      ]}
    />
    <div class="border-t pt-4">
      <RadioGroup
        value="http"
        disabled
        orientation="horizontal"
        options={[
          { value: 'http', label: 'HTTP' },
          { value: 'https', label: 'HTTPS' },
        ]}
      />
    </div>
  </div>
</Story>

<Story name="Select & Combobox / Placeholder, Disabled, Long Label">
  <div class="max-w-xs space-y-5">
    <div class="space-y-1.5">
      <span class="text-xs font-medium text-muted-foreground">Nothing selected</span>
      <Select value="" options={providerOptions} placeholder="Choose provider" />
    </div>
    <div class="space-y-1.5">
      <span class="text-xs font-medium text-muted-foreground">Disabled</span>
      <Select value="cloudflare" options={providerOptions} disabled />
    </div>
    <div class="space-y-1.5">
      <span class="text-xs font-medium text-muted-foreground">Long label truncates</span>
      <Select
        value="long"
        options={[
          { value: 'long', label: 'paperless-ngx-document-archive.media.home.arpa (10.0.1.45)' },
        ]}
      />
    </div>
    <div class="space-y-1.5">
      <span class="text-xs font-medium text-muted-foreground">Disabled combobox</span>
      <Combobox value="cidr_whitelist" options={middlewareOptions} disabled />
    </div>
  </div>
</Story>

<Story
  name="Select / Open"
  play={async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('combobox', { name: 'DNS provider' }))
    await expect(await screen.findByRole('option', { name: 'AWS Route 53' })).toBeVisible()
  }}
>
  <div class="min-h-[280px] max-w-xs">
    <Select value="cloudflare" options={providerOptions} ariaLabel="DNS provider" />
  </div>
</Story>

<Story
  name="Combobox / Filtered"
  play={async ({ canvasElement }) => {
    await userEvent.type(within(canvasElement).getByPlaceholderText('Search middleware...'), 'modify')
    await expect(await screen.findByRole('option', { name: 'Modify Request' })).toBeVisible()
  }}
>
  <div class="min-h-[240px] max-w-xs">
    <Combobox options={middlewareOptions} placeholder="Search middleware..." />
  </div>
</Story>

<Story
  name="Combobox / No Matches"
  play={async ({ canvasElement }) => {
    await userEvent.type(within(canvasElement).getByPlaceholderText('Search middleware...'), 'oauth')
    await expect(await screen.findByText('No middleware matches “oauth”')).toBeVisible()
  }}
>
  <div class="min-h-[200px] max-w-xs">
    <Combobox
      options={middlewareOptions}
      placeholder="Search middleware..."
      emptyText="No middleware matches “oauth”"
    />
  </div>
</Story>

<Story
  name="Combobox / Allow Custom"
  play={async ({ canvasElement }) => {
    const input = within(canvasElement).getByPlaceholderText('Choose or type category...')
    await expect(input).toHaveValue('Docker')
    await userEvent.click(input)
    await expect(await screen.findByRole('option', { name: 'Media' })).toBeVisible()
    await expect(await screen.findByRole('option', { name: 'Monitoring' })).toBeVisible()
    await userEvent.clear(input)
    await userEvent.type(input, 'Homelab')
    await expect(input).toHaveValue('Homelab')
  }}
>
  <div class="min-h-[240px] max-w-xs">
    <Combobox
      value="Docker"
      allowCustom
      options={[
        { value: 'Docker', label: 'Docker' },
        { value: 'Media', label: 'Media' },
        { value: 'Monitoring', label: 'Monitoring' },
      ]}
      placeholder="Choose or type category..."
    />
  </div>
</Story>
