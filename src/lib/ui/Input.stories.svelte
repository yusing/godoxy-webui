<script module lang="ts">
  import { defineMeta } from '@storybook/sveltekit'
  import Input from './Input.svelte'
  import Textarea from './Textarea.svelte'

  const { Story } = defineMeta({
    title: 'UI/Input & Textarea',
    component: Input,
    tags: ['autodocs'],
  })
</script>

<script lang="ts">
  let alias = $state('jellyfin')
  let rulesText = $state('on path glob(/api/*)\n  do pass\non default\n  do error 403 "Forbidden"')
  const rulesPlaceholder = 'on path glob(/api/*)\n  do pass'
  const invalidRules = 'on path_regex ^/v1/\n  do pass'
  const lockedRules = 'on default\n  do pass'
</script>

<Story name="Text Inputs" asChild>
  <div class="max-w-md space-y-4">
    <div class="space-y-1.5">
      <label class="text-xs font-medium text-muted-foreground" for="story-alias">Route Alias</label>
      <Input id="story-alias" bind:value={alias} placeholder="e.g. grafana" />
      <p class="text-xs text-muted-foreground">
        Current value: <code class="font-mono">{alias}</code>
      </p>
    </div>
    <div class="space-y-1.5">
      <label class="text-xs font-medium text-muted-foreground" for="story-secret">API Token</label>
      <Input id="story-secret" type="password" value="cf-token-super-secret" />
    </div>
    <div class="space-y-1.5">
      <label class="text-xs font-medium text-muted-foreground" for="story-disabled">
        Read-only Host
      </label>
      <Input id="story-disabled" value="127.0.0.1:8889" disabled />
    </div>
  </div>
</Story>

<Story name="Empty, Invalid and Readonly" asChild>
  <div class="max-w-md space-y-4">
    <div class="space-y-1.5">
      <label class="text-xs font-medium text-muted-foreground" for="story-empty">Route Alias</label>
      <Input id="story-empty" placeholder="e.g. grafana" />
    </div>
    <div class="space-y-1.5">
      <label class="text-xs font-medium text-muted-foreground" for="story-invalid">Port</label>
      <Input id="story-invalid" value="30000a" aria-invalid="true" aria-describedby="story-invalid-msg" />
      <p id="story-invalid-msg" class="text-xs text-destructive">Port must be a number from 1 to 65535.</p>
    </div>
    <div class="space-y-1.5">
      <label class="text-xs font-medium text-muted-foreground" for="story-readonly">Agent Address</label>
      <Input id="story-readonly" value="nas-01.home.arpa:8890" readonly />
    </div>
    <div class="space-y-1.5">
      <label class="text-xs font-medium text-muted-foreground" for="story-long">Upstream URL</label>
      <Input
        id="story-long"
        value="https://paperless-ngx-document-archive.media.home.arpa:8000/api/documents/?page_size=100"
      />
    </div>
  </div>
</Story>

<Story name="Textarea" asChild>
  <div class="max-w-lg space-y-1.5">
    <label class="text-xs font-medium text-muted-foreground" for="story-rules">
      Routing Rules Snippet
    </label>
    <Textarea id="story-rules" bind:value={rulesText} rows={5} class="font-mono text-xs" />
  </div>
</Story>

<Story name="Textarea States" asChild>
  <div class="grid max-w-3xl gap-4 sm:grid-cols-3">
    <div class="space-y-1.5">
      <label class="text-xs font-medium text-muted-foreground" for="story-ta-empty">Empty</label>
      <Textarea id="story-ta-empty" rows={4} placeholder={rulesPlaceholder} class="font-mono text-xs" />
    </div>
    <div class="space-y-1.5">
      <label class="text-xs font-medium text-muted-foreground" for="story-ta-invalid">Invalid</label>
      <Textarea
        id="story-ta-invalid"
        rows={4}
        value={invalidRules}
        aria-invalid="true"
        class="font-mono text-xs"
      />
      <p class="text-xs text-destructive">unknown matcher "path_regex"</p>
    </div>
    <div class="space-y-1.5">
      <label class="text-xs font-medium text-muted-foreground" for="story-ta-disabled">Disabled</label>
      <Textarea id="story-ta-disabled" rows={4} value={lockedRules} disabled class="font-mono text-xs" />
    </div>
  </div>
</Story>
