<script lang="ts">
  import { Loader2, RefreshCw } from '@lucide/svelte'
  import { i18n } from '@/i18n/index.svelte'
  import { renderAnsiToSafeHtml } from '@/lib/components/shell/error-tree'
  import { Badge, Button, Dialog } from '@/lib/ui'

  export type CertRenewStatus = 'idle' | 'running' | 'done' | 'error'

  interface Props {
    open?: boolean
    status: CertRenewStatus
    /** Renewal output chunks in arrival order; may contain ANSI color codes. */
    lines: string[]
    onRetry?: () => void
  }

  let { open = $bindable(false), status, lines, onRetry }: Props = $props()

  let logContainer = $state<HTMLDivElement | null>(null)

  $effect(() => {
    if (logContainer && lines.length > 0) {
      logContainer.scrollTop = logContainer.scrollHeight
    }
  })
</script>

<Dialog
  bind:open
  title={i18n.t('config.autocert.renewTitle')}
  description={i18n.t('config.autocert.renewDescription')}
  class="max-w-2xl"
>
  <div class="space-y-3">
    <div class="flex items-center justify-between gap-2">
      <Badge
        variant={status === 'done'
          ? 'success'
          : status === 'error'
            ? 'destructive'
            : 'secondary'}
      >
        {#if status === 'running'}
          <Loader2 class="mr-1 h-3 w-3 animate-spin" />
          {i18n.t('config.autocert.renewRunning')}
        {:else if status === 'done'}
          {i18n.t('config.autocert.renewDone')}
        {:else if status === 'error'}
          {i18n.t('config.autocert.renewError')}
        {:else}
          {i18n.t('config.autocert.renewIdle')}
        {/if}
      </Badge>
      {#if status !== 'running'}
        <Button variant="outline" size="xs" onclick={() => onRetry?.()}>
          <RefreshCw class="h-3 w-3" />
          <span>{i18n.t('config.autocert.renewRetry')}</span>
        </Button>
      {/if}
    </div>

    <div
      bind:this={logContainer}
      class="max-h-96 min-h-48 overflow-auto rounded-md border border-border bg-xterm-background p-3 font-mono text-xs leading-relaxed text-xterm-foreground"
    >
      {#if lines.length === 0}
        <span class="text-muted-foreground">{i18n.t('config.autocert.renewWaiting')}</span>
      {:else}
        {#each lines as line, idx (idx)}
          <!-- eslint-disable-next-line svelte/no-at-html-tags -->
          <div class="whitespace-pre-wrap break-words">{@html renderAnsiToSafeHtml(line)}</div>
        {/each}
      {/if}
    </div>
  </div>

  {#snippet footer()}
    <Button
      variant="outline"
      size="sm"
      onclick={() => {
        open = false
      }}
    >
      {i18n.t('config.diff.close')}
    </Button>
  {/snippet}
</Dialog>
