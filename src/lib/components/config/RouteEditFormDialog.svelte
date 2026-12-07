<script lang="ts">
  import { CheckCircle2 } from '@lucide/svelte'
  import { stringify as stringifyYAML } from 'yaml'
  import { i18n } from '@/i18n/index.svelte'
  import CodeMirrorEditor from '@/lib/components/common/CodeMirrorEditor.svelte'
  import GoDoxyErrorAlert from '@/lib/components/shell/GoDoxyErrorAlert.svelte'
  import type { GoDoxyErrorInput } from '@/lib/components/shell/error-tree'
  import { Alert, Button, Dialog } from '@/lib/ui'
  import { cn } from '@/lib/utils'
  import { viewport } from '@/lib/viewport.svelte'
  import { wsManager, type WSSubscription } from '@/lib/ws-manager.svelte'
  import type { JSONSchema } from '@/types/schema'
  import RouteEditForm from './RouteEditForm.svelte'

  interface Props {
    open?: boolean
    initialAlias: string
    initialRoute: Record<string, unknown>
    existingAliases?: string[]
    middlewareItemSchema?: JSONSchema | null
    onSave: (alias: string, route: Record<string, unknown>) => void
  }

  let {
    open = $bindable(false),
    initialAlias,
    initialRoute,
    existingAliases = [],
    middlewareItemSchema,
    onSave,
  }: Props = $props()

  let draftAlias = $state('')
  let draftRoute = $state<Record<string, unknown>>({})
  let mobileView = $state<'form' | 'preview'>('form')
  let validateState = $state<'idle' | 'valid' | 'error'>('idle')
  let validateError = $state<GoDoxyErrorInput>(null)
  let wsSub = $state<WSSubscription | null>(null)
  let formScrollEl = $state<HTMLDivElement | null>(null)
  let mobileFormScrollEl = $state<HTMLDivElement | null>(null)

  const trimmedAlias = $derived(draftAlias.trim())
  const isDuplicateAlias = $derived(
    trimmedAlias.length > 0 && existingAliases.includes(trimmedAlias)
  )

  $effect(() => {
    if (open) {
      draftAlias = initialAlias
      draftRoute = structuredClone($state.snapshot(initialRoute))
      mobileView = 'form'
      validateState = 'idle'
      validateError = null
    }
  })

  const previewYaml = $derived.by(() => {
    const { rules: _rules, ...withoutRules } = draftRoute
    void _rules
    const wrapped = draftAlias.trim() ? { [draftAlias.trim()]: withoutRules } : withoutRules
    try {
      return stringifyYAML(wrapped).trimEnd()
    } catch {
      return ''
    }
  })

  const fullValidationYaml = $derived.by(() => {
    const payload: Record<string, unknown> = { ...draftRoute }
    const trimmed = draftAlias.trim()
    if (trimmed) {
      payload.alias = trimmed
    }
    try {
      return stringifyYAML(payload)
    } catch {
      return ''
    }
  })

  // Connect WS /route/validate ONLY while dialog is open
  $effect(() => {
    if (!open) {
      wsSub = null
      return
    }

    const sub = wsManager.subscribe<unknown>({
      endpoint: '/route/validate',
      format: 'json',
      deduplicate: false,
      onOpen() {
        if (fullValidationYaml) {
          sub.send(fullValidationYaml)
        }
      },
      onMessage(payload) {
        if (typeof payload === 'object' && payload !== null) {
          const obj = payload as Record<string, unknown>
          if ('error' in obj && obj.error) {
            validateState = 'error'
            validateError = obj.error as GoDoxyErrorInput
            return
          }
          if (obj.message === 'route validated') {
            validateState = 'valid'
            validateError = null
            return
          }
        }
        validateState = 'valid'
        validateError = null
      },
    })
    wsSub = sub

    return () => {
      sub.unsubscribe()
      if (wsSub === sub) wsSub = null
    }
  })

  // Debounced send to WS /route/validate whenever YAML changes
  $effect(() => {
    if (!open || !wsSub) return
    const payload = fullValidationYaml
    const sub = wsSub
    const timer = setTimeout(() => {
      if (payload) {
        sub.send(payload)
      }
    }, 200)
    return () => clearTimeout(timer)
  })

  function handleSave() {
    if (!trimmedAlias || isDuplicateAlias) return
    onSave(trimmedAlias, draftRoute)
    open = false
  }
</script>

{#snippet previewPanel()}
  <div class="flex h-full min-h-0 flex-col gap-3">
    <div class="text-xs font-semibold text-muted-foreground">
      {i18n.t('config.routeForm.yamlPreview')}
    </div>
    <div class="min-h-0 flex-1 overflow-hidden">
      <CodeMirrorEditor
        language="yaml"
        value={previewYaml}
        readonly
        minHeight="240px"
        maxHeight="100%"
        class="h-full"
      />
    </div>
    <div class="shrink-0">
      {#if validateState === 'valid'}
        <Alert variant="success" title={i18n.t('config.routeForm.routeValid')}>
          {#snippet icon()}
            <CheckCircle2 class="h-4 w-4" />
          {/snippet}
          {i18n.t('config.routeForm.routeValidDesc')}
        </Alert>
      {:else if validateState === 'error' && validateError}
        <GoDoxyErrorAlert
          error={validateError}
          title={i18n.t('config.validationError')}
        />
      {/if}
    </div>
  </div>
{/snippet}

<Dialog
  bind:open
  title={i18n.t('config.routeForm.editTitle', { alias: initialAlias || draftAlias })}
  class="h-[88dvh] max-h-[88dvh] max-w-6xl"
>
  {#if viewport.isLg}
    <div class="grid h-full min-h-0 grid-cols-12 gap-5">
      <div bind:this={formScrollEl} class="col-span-8 min-h-0 overflow-y-auto pr-1">
        <RouteEditForm
          alias={draftAlias}
          route={draftRoute}
          {middlewareItemSchema}
          scrollRoot={formScrollEl}
          onAliasChange={(next) => {
            draftAlias = next
          }}
          onChange={(next) => {
            draftRoute = next
          }}
        />
      </div>
      <div class="col-span-4 min-h-0 border-l border-border pl-4">
        {@render previewPanel()}
      </div>
    </div>
  {:else}
    <div class="flex h-full min-h-0 flex-col gap-3">
      <div class="inline-flex w-fit items-center gap-1 rounded-lg border border-border bg-muted p-0.5">
        <button
          type="button"
          onclick={() => {
            mobileView = 'form'
          }}
          class={cn(
            'rounded-md px-3 py-1 text-xs font-medium cursor-pointer',
            mobileView === 'form'
              ? 'bg-card text-foreground shadow-xs'
              : 'text-muted-foreground hover:text-foreground'
          )}
        >
          {i18n.t('config.tabs.form')}
        </button>
        <button
          type="button"
          onclick={() => {
            mobileView = 'preview'
          }}
          class={cn(
            'rounded-md px-3 py-1 text-xs font-medium cursor-pointer',
            mobileView === 'preview'
              ? 'bg-card text-foreground shadow-xs'
              : 'text-muted-foreground hover:text-foreground'
          )}
        >
          {i18n.t('config.routeForm.previewAndValidate')}
        </button>
      </div>
      <div bind:this={mobileFormScrollEl} class="min-h-0 flex-1 overflow-y-auto">
        {#if mobileView === 'form'}
          <RouteEditForm
            alias={draftAlias}
            route={draftRoute}
            {middlewareItemSchema}
            scrollRoot={mobileFormScrollEl}
            onAliasChange={(next) => {
              draftAlias = next
            }}
            onChange={(next) => {
              draftRoute = next
            }}
          />
        {:else}
          {@render previewPanel()}
        {/if}
      </div>
    </div>
  {/if}

  {#snippet footer()}
    {#if isDuplicateAlias}
      <p class="mr-auto text-xs text-destructive">
        {i18n.t('config.provider.duplicateAlias', { alias: trimmedAlias })}
      </p>
    {/if}
    <Button
      variant="ghost"
      size="sm"
      onclick={() => {
        open = false
      }}
    >
      {i18n.t('dirtyGuard.cancel')}
    </Button>
    <Button
      variant="default"
      size="sm"
      disabled={!trimmedAlias || isDuplicateAlias}
      onclick={handleSave}
    >
      {i18n.t('config.routeForm.applyChanges')}
    </Button>
  {/snippet}
</Dialog>
