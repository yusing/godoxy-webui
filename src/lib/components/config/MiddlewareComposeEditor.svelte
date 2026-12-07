<script lang="ts">
  import { Plus, Trash2 } from '@lucide/svelte'
  import { i18n } from '@/i18n/index.svelte'
  import { NamedListInput } from '@/lib/components/form'
  import { Button, Input } from '@/lib/ui'
  import { cn } from '@/lib/utils'
  import type { JSONSchema } from '@/types/schema'
  import { middlewareUseToSnakeCase } from './config-helpers'

  interface Props {
    compose: Record<string, unknown>
    middlewareItemSchema?: JSONSchema | null
    onChange: (next: Record<string, unknown>) => void
  }

  let { compose, middlewareItemSchema, onChange }: Props = $props()

  let activeChain = $state('')
  let newChainName = $state('')

  const chainNames = $derived(Object.keys(compose).filter((k) => Object.hasOwn(compose, k)))

  $effect(() => {
    if (chainNames.length === 0) {
      activeChain = ''
    } else if (!chainNames.includes(activeChain)) {
      activeChain = chainNames[0]!
    }
  })

  const activeItems = $derived.by(() => {
    if (!activeChain || !Object.hasOwn(compose, activeChain)) return [] as Record<string, unknown>[]
    const raw = compose[activeChain]
    if (!Array.isArray(raw)) return [] as Record<string, unknown>[]
    return raw.map((item) => {
      if (typeof item === 'object' && item !== null && !Array.isArray(item)) {
        const rec = item as Record<string, unknown>
        if (typeof rec.use === 'string') {
          return { ...rec, use: middlewareUseToSnakeCase(rec.use) }
        }
        return rec
      }
      return { use: '' }
    })
  })

  function addChain() {
    const trimmed = newChainName.trim()
    if (!trimmed || Object.hasOwn(compose, trimmed)) return
    const next = { ...compose, [trimmed]: [] }
    onChange(next)
    activeChain = trimmed
    newChainName = ''
  }

  function deleteChain(name: string) {
    const next = { ...compose }
    delete next[name]
    onChange(next)
  }

  function renameChain(oldName: string, rawNextName: string): boolean {
    const trimmed = rawNextName.trim()
    if (!trimmed || trimmed === oldName || Object.hasOwn(compose, trimmed)) {
      return false
    }
    const next: Record<string, unknown> = {}
    for (const key of Object.keys(compose)) {
      if (!Object.hasOwn(compose, key)) continue
      next[key === oldName ? trimmed : key] = compose[key]
    }
    activeChain = trimmed
    onChange(next)
    return true
  }

  function updateChainItems(name: string, items: Record<string, unknown>[] | undefined) {
    const next = {
      ...compose,
      [name]: items ?? [],
    }
    onChange(next)
  }
</script>

<div class="space-y-4">
  <div class="flex flex-wrap items-center gap-2">
    <Input
      bind:value={newChainName}
      placeholder={i18n.t('config.middleware.newChainPlaceholder')}
      aria-label={i18n.t('config.middleware.newChainPlaceholder')}
      onkeydown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault()
          addChain()
        }
      }}
      class="max-w-xs font-mono text-xs"
    />
    <Button
      variant="outline"
      size="sm"
      disabled={!newChainName.trim() || Object.hasOwn(compose, newChainName.trim())}
      onclick={addChain}
    >
      <Plus class="h-3.5 w-3.5" />
      <span>{i18n.t('config.middleware.addChain')}</span>
    </Button>
  </div>

  {#if chainNames.length === 0}
    <div class="rounded-lg border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
      {i18n.t('config.middleware.noChains')}
    </div>
  {:else}
    <div class="flex flex-wrap items-center gap-1.5 border-b border-border pb-2">
      {#each chainNames as name (name)}
        {@const isActive = activeChain === name}
        <div
          class={cn(
            'inline-flex items-center rounded-md border text-xs transition-colors',
            isActive
              ? 'border-primary/40 bg-secondary text-secondary-foreground'
              : 'border-border bg-card text-muted-foreground hover:text-foreground'
          )}
        >
          <button
            type="button"
            onclick={() => {
              activeChain = name
            }}
            class="px-2.5 py-1.5 font-mono font-medium cursor-pointer"
          >
            {name}
          </button>
          <button
            type="button"
            aria-label={i18n.t('config.middleware.deleteChain', { name })}
            onclick={() => deleteChain(name)}
            class="inline-flex h-6 w-6 items-center justify-center rounded-r-md text-muted-foreground transition-colors hover:bg-destructive/15 hover:text-destructive cursor-pointer"
          >
            <Trash2 class="h-3 w-3" />
          </button>
        </div>
      {/each}
    </div>

    {#if activeChain}
      <div class="flex items-center gap-2">
        <label
          for="middleware-chain-rename"
          class="shrink-0 text-xs font-medium text-muted-foreground"
        >
          {i18n.t('config.middleware.renameChain')}
        </label>
        <Input
          id="middleware-chain-rename"
          value={activeChain}
          aria-label={i18n.t('config.middleware.renameChain')}
          class="h-8 max-w-xs font-mono text-xs"
          onblur={(e) => {
            const input = e.currentTarget as HTMLInputElement
            if (!renameChain(activeChain, input.value)) {
              input.value = activeChain
            }
          }}
          onkeydown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              ;(e.currentTarget as HTMLInputElement).blur()
            }
          }}
        />
      </div>

      <NamedListInput
        schema={middlewareItemSchema}
        keyField="use"
        normalizeKey={middlewareUseToSnakeCase}
        items={activeItems}
        setUndefinedWhenEmpty={false}
        addLabel={i18n.t('config.entrypoint.addMiddleware')}
        onChange={(next) => updateChainItems(activeChain, next)}
      />
    {/if}
  {/if}
</div>
