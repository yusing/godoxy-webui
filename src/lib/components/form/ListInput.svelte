<script lang="ts">
  import { Plus, Trash2 } from '@lucide/svelte'
  import { i18n } from '@/i18n/index.svelte'
  import { Button, Combobox, Input, Select, type ComboboxOption, type SelectOption } from '@/lib/ui'
  import { cn } from '@/lib/utils'
  import {
    type JSONSchema,
    getAllowedValues,
    getDescription,
    getTitle,
    isEnumOnlySchema,
  } from '@/types/schema'
  import { getItemsSchema, resolveEffectiveSchema } from './schema-helpers'

  interface Props {
    schema?: JSONSchema | null
    fieldKey?: string
    label?: string
    description?: string
    values?: string[]
    placeholder?: string
    required?: boolean
    disabled?: boolean
    setUndefinedWhenEmpty?: boolean
    addLabel?: string
    emptyText?: string
    onChange: (next: string[] | undefined) => void
    class?: string
  }

  let {
    schema,
    fieldKey,
    label,
    description,
    values,
    placeholder,
    required = false,
    disabled = false,
    setUndefinedWhenEmpty = true,
    addLabel,
    emptyText,
    onChange,
    class: className = '',
  }: Props = $props()

  let draft = $state('')

  const effectiveSchema = $derived(resolveEffectiveSchema(schema))
  const itemSchema = $derived(resolveEffectiveSchema(getItemsSchema(effectiveSchema)))
  const resolvedLabel = $derived(label ?? getTitle(effectiveSchema, fieldKey, i18n.tSchema))
  const resolvedDescription = $derived(
    description ?? getDescription(effectiveSchema, i18n.tSchema)
  )
  const itemAllowed = $derived(
    getAllowedValues(itemSchema).filter((v): v is string => typeof v === 'string' && v.length > 0)
  )
  const isEnumOnly = $derived(isEnumOnlySchema(itemSchema))
  const itemOptions = $derived<SelectOption[]>(
    isEnumOnly ? itemAllowed.map((v) => ({ value: v, label: v })) : []
  )
  const suggestionOptions = $derived<ComboboxOption[]>(
    !isEnumOnly ? itemAllowed.map((v) => ({ value: v, label: v })) : []
  )

  const resolvedPlaceholder = $derived.by(() => {
    if (placeholder !== undefined) return placeholder
    const examples = itemSchema?.examples ?? effectiveSchema?.examples
    if (Array.isArray(examples) && examples.length > 0 && typeof examples[0] === 'string') {
      return examples[0]
    }
    return i18n.t('form.addItemPlaceholder')
  })

  const items = $derived(Array.isArray(values) ? values : [])

  function emit(next: string[]) {
    if (next.length === 0) {
      onChange(setUndefinedWhenEmpty ? undefined : [])
      return
    }
    onChange(next)
  }

  function updateItem(index: number, nextVal: string) {
    const next = [...items]
    next[index] = nextVal
    emit(next)
  }

  function removeItem(index: number) {
    const next = items.filter((_, i) => i !== index)
    emit(next)
  }

  function addItem() {
    const trimmed = draft.trim()
    if (!trimmed) {
      if (itemAllowed.length > 0) {
        emit([...items, itemAllowed[0]!])
      } else {
        emit([...items, ''])
      }
      return
    }
    emit([...items, trimmed])
    draft = ''
  }

  function handleDraftKeydown(event: KeyboardEvent) {
    if (event.defaultPrevented) return
    const target = event.currentTarget as HTMLElement | null
    if (target?.getAttribute('aria-expanded') === 'true') return
    if (event.key === 'Enter') {
      event.preventDefault()
      if (draft.trim()) {
        addItem()
      }
    }
  }
</script>

<div class={cn('space-y-2', className)}>
  {#if resolvedLabel || resolvedDescription}
    <div class="space-y-0.5">
      {#if resolvedLabel}
        <div class="flex items-center gap-1 text-xs font-medium text-foreground">
          <span>{resolvedLabel}</span>
          {#if required}
            <span class="text-destructive" aria-hidden="true">*</span>
          {/if}
        </div>
      {/if}
      {#if resolvedDescription}
        <p class="text-xs text-muted-foreground">{resolvedDescription}</p>
      {/if}
    </div>
  {/if}

  {#if items.length > 0}
    <div class="space-y-1.5">
      {#each items as item, idx (idx)}
        <div class="flex items-center gap-1.5">
          {#if itemOptions.length > 0}
            <Select
              value={item}
              options={itemOptions}
              {disabled}
              ariaLabel={`${resolvedLabel} #${idx + 1}`}
              onValueChange={(next) => updateItem(idx, next)}
              class="flex-1"
            />
          {:else if suggestionOptions.length > 0}
            <Combobox
              value={item}
              options={suggestionOptions}
              allowCustom
              placeholder={resolvedPlaceholder}
              {disabled}
              ariaLabel={`${resolvedLabel} #${idx + 1}`}
              onValueChange={(next) => updateItem(idx, next)}
              class="flex-1"
              inputClass="font-mono text-xs"
            />
          {:else}
            <Input
              value={item}
              placeholder={resolvedPlaceholder}
              {disabled}
              aria-label={`${resolvedLabel} #${idx + 1}`}
              oninput={(e) => updateItem(idx, (e.currentTarget as HTMLInputElement).value)}
              class="flex-1 font-mono text-xs"
            />
          {/if}
          <Button
            variant="ghost"
            size="icon-sm"
            {disabled}
            aria-label={i18n.t('form.removeItem')}
            onclick={() => removeItem(idx)}
            class="shrink-0 text-muted-foreground hover:text-destructive"
          >
            <Trash2 class="h-3.5 w-3.5" />
          </Button>
        </div>
      {/each}
    </div>
  {:else if emptyText}
    <p class="text-xs text-muted-foreground">{emptyText}</p>
  {/if}

  <div class="flex items-center gap-1.5">
    {#if itemOptions.length === 0}
      {#if suggestionOptions.length > 0}
        <Combobox
          bind:value={draft}
          options={suggestionOptions}
          allowCustom
          placeholder={resolvedPlaceholder}
          {disabled}
          ariaLabel={addLabel ?? i18n.t('form.addItem')}
          onkeydown={handleDraftKeydown}
          class="flex-1"
          inputClass="font-mono text-xs"
        />
      {:else}
        <Input
          bind:value={draft}
          placeholder={resolvedPlaceholder}
          {disabled}
          aria-label={addLabel ?? i18n.t('form.addItem')}
          onkeydown={handleDraftKeydown}
          class="flex-1 font-mono text-xs"
        />
      {/if}
    {/if}
    <Button variant="outline" size="sm" {disabled} onclick={addItem} class="shrink-0">
      <Plus class="h-3.5 w-3.5" />
      <span>{addLabel ?? i18n.t('form.add')}</span>
    </Button>
  </div>
</div>
