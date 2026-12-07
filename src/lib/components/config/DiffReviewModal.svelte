<script lang="ts">
  import { i18n } from '@/i18n/index.svelte'
  import { Badge, Button, Dialog } from '@/lib/ui'
  import { formatDiffValue, getValueAtPath } from './config-helpers'

  interface Props {
    open?: boolean
    filename: string
    originalObject: unknown
    parsedObject: unknown
    changedPaths: string[]
    onSave?: () => void | boolean | Promise<void | boolean>
    saving?: boolean
  }

  let {
    open = $bindable(false),
    filename,
    originalObject,
    parsedObject,
    changedPaths,
    onSave,
    saving = false,
  }: Props = $props()
</script>

<Dialog
  bind:open
  title={i18n.t('config.diff.title', { filename })}
  description={i18n.t('config.diff.description')}
  class="max-w-3xl"
>
  {#if changedPaths.length === 0}
    <div class="rounded-md border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
      {i18n.t('config.diff.noChanges')}
    </div>
  {:else}
    <div class="space-y-3">
      {#each changedPaths as path (path)}
        {@const beforeVal = getValueAtPath(originalObject, path)}
        {@const afterVal = getValueAtPath(parsedObject, path)}
        <div class="overflow-hidden rounded-lg border border-border bg-card">
          <div class="flex items-center justify-between gap-2 border-b border-border bg-muted/40 px-3 py-1.5">
            <span class="truncate font-mono text-xs font-semibold text-foreground">{path}</span>
            <Badge variant={beforeVal === undefined ? 'success' : afterVal === undefined ? 'destructive' : 'secondary'}>
              {#if beforeVal === undefined}
                {i18n.t('config.diff.added')}
              {:else if afterVal === undefined}
                {i18n.t('config.diff.removed')}
              {:else}
                {i18n.t('config.diff.modified')}
              {/if}
            </Badge>
          </div>
          <div class="grid grid-cols-1 divide-y divide-border sm:grid-cols-2 sm:divide-x sm:divide-y-0">
            <div class="space-y-1 bg-destructive/5 p-3">
              <div class="text-[11px] font-medium text-muted-foreground">
                {i18n.t('config.diff.before')}
              </div>
              <pre class="max-h-56 overflow-auto whitespace-pre-wrap break-all font-mono text-xs text-foreground">{formatDiffValue(beforeVal)}</pre>
            </div>
            <div class="space-y-1 bg-tone-running/5 p-3">
              <div class="text-[11px] font-medium text-muted-foreground">
                {i18n.t('config.diff.after')}
              </div>
              <pre class="max-h-56 overflow-auto whitespace-pre-wrap break-all font-mono text-xs text-foreground">{formatDiffValue(afterVal)}</pre>
            </div>
          </div>
        </div>
      {/each}
    </div>
  {/if}

  {#snippet footer()}
    <Button
      variant="ghost"
      size="sm"
      onclick={() => {
        open = false
      }}
    >
      {i18n.t('config.diff.close')}
    </Button>
    {#if onSave && changedPaths.length > 0}
      <Button
        variant="default"
        size="sm"
        disabled={saving}
        onclick={async () => {
          const result = await onSave()
          if (result !== false) {
            open = false
          }
        }}
      >
        {saving ? i18n.t('config.saving') : i18n.t('config.save')}
      </Button>
    {/if}
  {/snippet}
</Dialog>
