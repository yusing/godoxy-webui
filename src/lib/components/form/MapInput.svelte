<script lang="ts">
  import { ChevronDown, ChevronRight, Plus, Trash2 } from '@lucide/svelte'
  import { SvelteSet } from 'svelte/reactivity'
  import { i18n } from '@/i18n/index.svelte'
  import { Button, Input } from '@/lib/ui'
  import { cn } from '@/lib/utils'
  import {
    type JSONSchema,
    getDescription,
    getInputType,
    getRequired,
    getTitle,
  } from '@/types/schema'
  import FieldInput from './FieldInput.svelte'
  import ListInput from './ListInput.svelte'
  // oxlint-disable-next-line import/no-self-import
  import MapInputSelf from './MapInput.svelte'
  import {
    allowsAdditionalProperties,
    cleanRecord,
    getAdditionalPropertiesSchema,
    getItemsSchema,
    getSchemaProperties,
    isPlainRecord,
    resolveEffectiveSchema,
  } from './schema-helpers'

  interface Props {
    schema?: JSONSchema | null
    fieldKey?: string
    label?: string
    description?: string
    value?: Record<string, unknown>
    omitKeys?: string[]
    hideUnknown?: boolean
    disabled?: boolean
    setUndefinedWhenEmpty?: boolean
    keyPlaceholder?: string
    valuePlaceholder?: string
    addLabel?: string
    onChange: (next: Record<string, unknown> | undefined) => void
    class?: string
  }

  let {
    schema,
    fieldKey,
    label,
    description,
    value,
    omitKeys = [],
    hideUnknown = false,
    disabled = false,
    setUndefinedWhenEmpty = true,
    keyPlaceholder,
    valuePlaceholder,
    addLabel,
    onChange,
    class: className = '',
  }: Props = $props()

  let newKey = $state('')
  let newVal = $state('')
  const collapsedKeys = new SvelteSet<string>()

  const effectiveSchema = $derived(resolveEffectiveSchema(schema))
  const properties = $derived(getSchemaProperties(effectiveSchema))
  const propertyEntries = $derived(
    Object.entries(properties).filter(([k]) => !omitKeys.includes(k))
  )
  const requiredSet = $derived(new Set(getRequired(effectiveSchema)))
  const additionalSchema = $derived(getAdditionalPropertiesSchema(effectiveSchema))
  const hasAdditional = $derived(
    allowsAdditionalProperties(effectiveSchema) || (!hideUnknown && propertyEntries.length === 0)
  )
  const additionalType = $derived(getInputType(additionalSchema))
  const additionalIsObject = $derived(additionalType === 'object')

  const resolvedLabel = $derived(
    label ?? (fieldKey ? getTitle(effectiveSchema, fieldKey, i18n.tSchema) : '')
  )
  const resolvedDescription = $derived(
    description ?? (label || fieldKey ? getDescription(effectiveSchema, i18n.tSchema) : undefined)
  )

  const recordValue = $derived<Record<string, unknown>>(isPlainRecord(value) ? value : {})

  const dynamicEntries = $derived.by(() => {
    if (!hasAdditional) return [] as [string, unknown][]
    const known = new Set(Object.keys(properties))
    const omitted = new Set(omitKeys)
    const out: [string, unknown][] = []
    for (const k of Object.keys(recordValue)) {
      if (!Object.hasOwn(recordValue, k)) continue
      if (known.has(k) || omitted.has(k)) continue
      out.push([k, recordValue[k]])
    }
    return out
  })

  function emitRecord(next: Record<string, unknown>) {
    const cleaned = cleanRecord(next)
    if (!cleaned) {
      onChange(setUndefinedWhenEmpty ? undefined : {})
      return
    }
    onChange(cleaned)
  }

  function updateProp(key: string, nextVal: unknown) {
    const next = { ...recordValue }
    if (nextVal === undefined) {
      delete next[key]
    } else {
      next[key] = nextVal
    }
    emitRecord(next)
  }

  function removeDynamicKey(key: string) {
    const next = { ...recordValue }
    delete next[key]
    collapsedKeys.delete(key)
    emitRecord(next)
  }

  function addDynamicEntry() {
    const trimmedKey = newKey.trim()
    if (!trimmedKey || Object.hasOwn(recordValue, trimmedKey)) return
    const next = { ...recordValue }
    if (additionalIsObject) {
      next[trimmedKey] = {}
    } else if (additionalType === 'array') {
      next[trimmedKey] = []
    } else {
      next[trimmedKey] = newVal.trim()
    }
    newKey = ''
    newVal = ''
    emitRecord(next)
  }

  function toggleCollapse(key: string) {
    if (collapsedKeys.has(key)) {
      collapsedKeys.delete(key)
    } else {
      collapsedKeys.add(key)
    }
  }
</script>

<div class={cn('space-y-3', className)}>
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

  {#if propertyEntries.length > 0}
    <div class="space-y-3">
      {#each propertyEntries as [propKey, propSchema] (propKey)}
        {@const propType = getInputType(propSchema)}
        {@const propVal = Object.hasOwn(recordValue, propKey) ? recordValue[propKey] : undefined}
        {@const propRequired = requiredSet.has(propKey)}

        {#if propType === 'array'}
          {@const itemSchema = getItemsSchema(propSchema)}
          {@const itemType = getInputType(itemSchema)}
          {#if itemType !== 'object'}
            <ListInput
              schema={propSchema}
              fieldKey={propKey}
              values={Array.isArray(propVal) ? propVal.map(String) : undefined}
              required={propRequired}
              {disabled}
              onChange={(next) => updateProp(propKey, next)}
            />
          {/if}
        {:else if propType === 'object'}
          <div class="rounded-md border border-border bg-muted/25 p-3">
            <MapInputSelf
              schema={propSchema}
              fieldKey={propKey}
              value={isPlainRecord(propVal) ? propVal : undefined}
              {disabled}
              onChange={(next) => updateProp(propKey, next)}
            />
          </div>
        {:else}
          <FieldInput
            schema={propSchema}
            fieldKey={propKey}
            value={propVal}
            required={propRequired}
            {disabled}
            onChange={(next) => updateProp(propKey, next)}
          />
        {/if}
      {/each}
    </div>
  {/if}

  {#if hasAdditional}
    <div class="space-y-2">
      {#each dynamicEntries as [entryKey, entryVal] (entryKey)}
        {#if additionalIsObject}
          {@const isCollapsed = collapsedKeys.has(entryKey)}
          <div class="rounded-md border border-border bg-card">
            <div
              class="flex items-center justify-between gap-2 border-b border-border/60 px-3 py-2"
            >
              <button
                type="button"
                onclick={() => toggleCollapse(entryKey)}
                class="flex min-w-0 flex-1 items-center gap-1.5 text-left text-xs font-semibold text-foreground cursor-pointer"
              >
                {#if isCollapsed}
                  <ChevronRight class="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                {:else}
                  <ChevronDown class="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                {/if}
                <span class="truncate font-mono">{entryKey}</span>
              </button>
              <Button
                variant="ghost"
                size="icon-sm"
                {disabled}
                aria-label={i18n.t('form.removeItem')}
                onclick={() => removeDynamicKey(entryKey)}
                class="h-6 w-6 text-muted-foreground hover:text-destructive"
              >
                <Trash2 class="h-3.5 w-3.5" />
              </Button>
            </div>
            {#if !isCollapsed}
              <div class="p-3">
                <MapInputSelf
                  schema={additionalSchema}
                  value={isPlainRecord(entryVal) ? entryVal : {}}
                  setUndefinedWhenEmpty={false}
                  {disabled}
                  onChange={(next) => updateProp(entryKey, next ?? {})}
                />
              </div>
            {/if}
          </div>
        {:else if additionalType === 'array'}
          <div class="rounded-md border border-border bg-card p-3">
            <div class="mb-2 flex items-center justify-between gap-2">
              <span class="truncate font-mono text-xs font-semibold text-foreground">
                {entryKey}
              </span>
              <Button
                variant="ghost"
                size="icon-sm"
                {disabled}
                aria-label={i18n.t('form.removeItem')}
                onclick={() => removeDynamicKey(entryKey)}
                class="h-6 w-6 text-muted-foreground hover:text-destructive"
              >
                <Trash2 class="h-3.5 w-3.5" />
              </Button>
            </div>
            <ListInput
              schema={additionalSchema}
              values={Array.isArray(entryVal) ? entryVal.map(String) : []}
              setUndefinedWhenEmpty={false}
              {disabled}
              onChange={(next) => updateProp(entryKey, next ?? [])}
            />
          </div>
        {:else}
          <div class="flex items-center gap-1.5">
            <div
              class="flex h-9 min-w-[7rem] max-w-[12rem] shrink-0 items-center truncate rounded-md border border-border bg-muted/50 px-2.5 font-mono text-xs font-medium text-foreground"
              title={entryKey}
            >
              {entryKey}
            </div>
            <div class="min-w-0 flex-1">
              <FieldInput
                schema={additionalSchema}
                label=""
                value={entryVal}
                placeholder={valuePlaceholder}
                {disabled}
                onChange={(next) => updateProp(entryKey, next ?? '')}
              />
            </div>
            <Button
              variant="ghost"
              size="icon-sm"
              {disabled}
              aria-label={i18n.t('form.removeItem')}
              onclick={() => removeDynamicKey(entryKey)}
              class="shrink-0 text-muted-foreground hover:text-destructive"
            >
              <Trash2 class="h-3.5 w-3.5" />
            </Button>
          </div>
        {/if}
      {/each}

      <div class="flex flex-wrap items-center gap-1.5">
        <Input
          bind:value={newKey}
          placeholder={keyPlaceholder ?? i18n.t('form.keyPlaceholder')}
          {disabled}
          aria-label={keyPlaceholder ?? i18n.t('form.keyPlaceholder')}
          onkeydown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              addDynamicEntry()
            }
          }}
          class="min-w-[8rem] flex-1 font-mono text-xs"
        />
        {#if !additionalIsObject && additionalType !== 'array'}
          <Input
            bind:value={newVal}
            placeholder={valuePlaceholder ?? i18n.t('form.valuePlaceholder')}
            {disabled}
            aria-label={valuePlaceholder ?? i18n.t('form.valuePlaceholder')}
            onkeydown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                addDynamicEntry()
              }
            }}
            class="min-w-[10rem] flex-[1.5] font-mono text-xs"
          />
        {/if}
        <Button
          variant="outline"
          size="sm"
          disabled={disabled || !newKey.trim() || Object.hasOwn(recordValue, newKey.trim())}
          onclick={addDynamicEntry}
          class="shrink-0"
        >
          <Plus class="h-3.5 w-3.5" />
          <span>{addLabel ?? i18n.t('form.add')}</span>
        </Button>
      </div>
    </div>
  {/if}
</div>
