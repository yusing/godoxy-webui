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

<Story name="Textarea" asChild>
  <div class="max-w-lg space-y-1.5">
    <label class="text-xs font-medium text-muted-foreground" for="story-rules">
      Routing Rules Snippet
    </label>
    <Textarea id="story-rules" bind:value={rulesText} rows={5} class="font-mono text-xs" />
  </div>
</Story>
