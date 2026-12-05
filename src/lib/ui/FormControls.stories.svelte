<script module lang="ts">
  import { defineMeta } from '@storybook/sveltekit'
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
