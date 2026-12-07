<script lang="ts">
  import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, Plus, Trash2 } from '@lucide/svelte'
  import { SvelteSet } from 'svelte/reactivity'
  import { i18n } from '@/i18n/index.svelte'
  import { Badge, Button, Select, type SelectOption } from '@/lib/ui'
  import { cn } from '@/lib/utils'
  import { type JSONSchema, getDescription, getTitle } from '@/types/schema'
  import MapInput from './MapInput.svelte'
  import {
    getBranchKeyOptions,
    getItemsSchema,
    getUnionBranches,
    resolveBranchByKey,
    resolveEffectiveSchema,
  } from './schema-helpers'

  interface Props {
    schema?: JSONSchema | null
    fieldKey?: string
    label?: string
    description?: string
    keyField: string
    nameField?: string
    items?: Record<string, unknown>[]
    normalizeKey?: (raw: string) => string
    disabled?: boolean
    setUndefinedWhenEmpty?: boolean
    addLabel?: string
    emptyText?: string
    onChange: (next: Record<string, unknown>[] | undefined) => void
    class?: string
  }

  let {
    schema,
    fieldKey,
    label,
    description,
    keyField,
    nameField,
    items,
    normalizeKey,
    disabled = false,
    setUndefinedWhenEmpty = true,
    addLabel,
    emptyText,
    onChange,
    class: className = '',
  }: Props = $props()

  const collapsedIndices = new SvelteSet<number>()
  let selectedAddKey = $state('')

  const effectiveSchema = $derived(resolveEffectiveSchema(schema))
  const itemSchema = $derived(
    effectiveSchema?.items
      ? resolveEffectiveSchema(getItemsSchema(effectiveSchema))
      : effectiveSchema
  )
  const isUnionItem = $derived(getUnionBranches(itemSchema).length > 0)
  const branchKeyOptions = $derived(isUnionItem ? getBranchKeyOptions(itemSchema, keyField) : [])
  const selectOptions = $derived<SelectOption[]>(
    branchKeyOptions.map((opt) => ({ value: opt, label: opt }))
  )

  const resolvedLabel = $derived(
    label ?? (fieldKey ? getTitle(effectiveSchema, fieldKey, i18n.tSchema) : '')
  )
  const resolvedDescription = $derived(
    description ?? (label || fieldKey ? getDescription(effectiveSchema, i18n.tSchema) : undefined)
  )

  const list = $derived(Array.isArray(items) ? items : [])

  function getItemKey(item: Record<string, unknown>): string {
    const raw = typeof item[keyField] === 'string' ? item[keyField] : ''
    return normalizeKey ? normalizeKey(raw) : raw
  }

  function getItemTitle(item: Record<string, unknown>, index: number): string {
    if (nameField && typeof item[nameField] === 'string' && item[nameField].trim()) {
      return item[nameField].trim()
    }
    const keyVal = getItemKey(item)
    if (keyVal) return keyVal
    return `#${index + 1}`
  }

  function emit(next: Record<string, unknown>[]) {
    if (next.length === 0) {
      onChange(setUndefinedWhenEmpty ? undefined : [])
      return
    }
    onChange(next)
  }

  function addItem() {
    if (isUnionItem) {
      const nextKey = selectedAddKey || branchKeyOptions[0] || ''
      if (!nextKey) return
      const created: Record<string, unknown> = { [keyField]: nextKey }
      if (nameField) {
        created[nameField] = ''
      }
      emit([...list, created])
      return
    }
    emit([...list, { [keyField]: '' }])
  }

  function updateItem(index: number, nextItem: Record<string, unknown>) {
    const next = [...list]
    next[index] = nextItem
    emit(next)
  }

  function changeItemKey(index: number, nextKey: string) {
    const current = list[index] ?? {}
    const updated: Record<string, unknown> = { [keyField]: nextKey }
    if (nameField && typeof current[nameField] === 'string') {
      updated[nameField] = current[nameField]
    }
    updateItem(index, updated)
  }

  function removeItem(index: number) {
    collapsedIndices.delete(index)
    emit(list.filter((_, i) => i !== index))
  }

  function moveItem(index: number, delta: -1 | 1) {
    const target = index + delta
    if (target < 0 || target >= list.length) return
    const next = [...list]
    const [moved] = next.splice(index, 1)
    if (moved !== undefined) {
      next.splice(target, 0, moved)
      emit(next)
    }
  }

  function toggleCollapse(index: number) {
    if (collapsedIndices.has(index)) {
      collapsedIndices.delete(index)
    } else {
      collapsedIndices.add(index)
    }
  }
</script>

<div class={cn('space-y-2.5', className)}>
  {#if resolvedLabel || resolvedDescription}
    <div class="space-y-0.5">
      {#if resolvedLabel}
        <div class="text-xs font-semibold text-foreground">{resolvedLabel}</div>
      {/if}
      {#if resolvedDescription}
        <p class="text-xs text-muted-foreground">{resolvedDescription}</p>
      {/if}
    </div>
  {/if}

  {#if list.length === 0}
    <div
      class="rounded-md border border-dashed border-border px-3 py-4 text-center text-xs text-muted-foreground"
    >
      {emptyText ?? i18n.t('form.emptyList')}
    </div>
  {:else}
    <div class="space-y-2">
      {#each list as item, idx (idx)}
        {@const itemKey = getItemKey(item)}
        {@const branchSchema = isUnionItem
          ? resolveBranchByKey(itemSchema, keyField, itemKey)
          : itemSchema}
        {@const isCollapsed = collapsedIndices.has(idx)}
        <div class="rounded-md border-l-2 border-border/70 bg-muted/25">
          <div class="flex items-center justify-between gap-2 px-3 py-2">
            <button
              type="button"
              onclick={() => toggleCollapse(idx)}
              class="flex min-w-0 flex-1 items-center gap-2 text-left text-xs font-semibold text-foreground cursor-pointer"
            >
              {#if isCollapsed}
                <ChevronRight class="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              {:else}
                <ChevronDown class="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              {/if}
              <span class="truncate">{getItemTitle(item, idx)}</span>
              {#if nameField && itemKey}
                <Badge variant="outline" class="font-mono text-[10px]">{itemKey}</Badge>
              {/if}
            </button>
            <div class="flex shrink-0 items-center gap-0.5">
              <Button
                variant="ghost"
                size="icon-sm"
                disabled={disabled || idx === 0}
                aria-label={i18n.t('form.moveUp')}
                onclick={() => moveItem(idx, -1)}
                class="h-6 w-6 text-muted-foreground"
              >
                <ArrowUp class="h-3 w-3" />
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                disabled={disabled || idx === list.length - 1}
                aria-label={i18n.t('form.moveDown')}
                onclick={() => moveItem(idx, 1)}
                class="h-6 w-6 text-muted-foreground"
              >
                <ArrowDown class="h-3 w-3" />
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                {disabled}
                aria-label={i18n.t('form.removeItem')}
                onclick={() => removeItem(idx)}
                class="h-6 w-6 text-muted-foreground hover:text-destructive"
              >
                <Trash2 class="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>

          {#if !isCollapsed}
            <div class="space-y-3 border-t border-border/50 p-3">
              {#if isUnionItem}
                <div class="space-y-1.5">
                  <div class="text-xs font-medium text-foreground">
                    {getTitle(branchSchema?.properties?.[keyField], keyField, i18n.tSchema)}
                  </div>
                  <Select
                    value={itemKey}
                    options={selectOptions}
                    {disabled}
                    ariaLabel={keyField}
                    onValueChange={(nextKey) => changeItemKey(idx, nextKey)}
                  />
                </div>
                <MapInput
                  schema={branchSchema}
                  value={item}
                  omitKeys={[keyField]}
                  hideUnknown
                  setUndefinedWhenEmpty={false}
                  {disabled}
                  onChange={(nextMap) => {
                    updateItem(idx, { ...(nextMap ?? {}), [keyField]: itemKey })
                  }}
                />
              {:else}
                <MapInput
                  schema={branchSchema}
                  value={item}
                  hideUnknown
                  setUndefinedWhenEmpty={false}
                  {disabled}
                  onChange={(nextMap) => updateItem(idx, nextMap ?? {})}
                />
              {/if}
            </div>
          {/if}
        </div>
      {/each}
    </div>
  {/if}

  <div class="flex flex-wrap items-center gap-2">
    {#if isUnionItem && selectOptions.length > 0}
      <Select
        value={selectedAddKey || branchKeyOptions[0] || ''}
        options={selectOptions}
        {disabled}
        ariaLabel={addLabel ?? i18n.t('form.add')}
        onValueChange={(next) => {
          selectedAddKey = next
        }}
        class="w-48"
      />
    {/if}
    <Button variant="outline" size="sm" {disabled} onclick={addItem} class="h-9 shrink-0">
      <Plus class="h-3.5 w-3.5" />
      <span>{addLabel ?? i18n.t('form.add')}</span>
    </Button>
  </div>
</div>
