<script lang="ts">
  import { Eye, EyeOff } from '@lucide/svelte'
  import { i18n } from '@/i18n/index.svelte'
  import { Combobox, Input, Select, Switch, type ComboboxOption, type SelectOption } from '@/lib/ui'
  import { cn } from '@/lib/utils'
  import {
    type JSONSchema,
    coerceBooleanValue,
    getAllowedValues,
    getDefaultValue,
    getDescription,
    getInputType,
    getTitle,
    isEnumOnlySchema,
  } from '@/types/schema'
  import { resolveEffectiveSchema } from './schema-helpers'

  interface Props {
    schema?: JSONSchema | null
    fieldKey?: string
    label?: string
    description?: string
    value?: unknown
    required?: boolean
    placeholder?: string
    disabled?: boolean
    sensitive?: boolean
    clearable?: boolean
    onChange: (next: unknown) => void
    class?: string
  }

  let {
    schema,
    fieldKey,
    label,
    description,
    value,
    required = false,
    placeholder,
    disabled = false,
    sensitive = false,
    clearable = true,
    onChange,
    class: className = '',
  }: Props = $props()

  const UNSET_SENTINEL = '__godoxy_unset__'

  let revealSecret = $state(false)

  const effectiveSchema = $derived(resolveEffectiveSchema(schema))
  const resolvedLabel = $derived(label ?? getTitle(effectiveSchema, fieldKey, i18n.tSchema))
  const resolvedDescription = $derived(
    description ?? getDescription(effectiveSchema, i18n.tSchema)
  )
  const inputType = $derived(getInputType(effectiveSchema))
  const defaultValue = $derived(getDefaultValue(effectiveSchema))
  const allowedValues = $derived(
    getAllowedValues(effectiveSchema).filter(
      (v): v is string | number => v !== null && typeof v !== 'boolean'
    )
  )
  const isEnumOnly = $derived(isEnumOnlySchema(effectiveSchema))
  const suggestionOptions = $derived<ComboboxOption[]>(
    !isEnumOnly ? allowedValues.map((v) => ({ value: String(v), label: String(v) })) : []
  )

  const isSecretField = $derived(
    sensitive ||
      (fieldKey !== undefined &&
        /(?:password|secret|token|api_key|license_key|hmac)/i.test(fieldKey))
  )

  const resolvedPlaceholder = $derived.by(() => {
    if (placeholder !== undefined) return placeholder
    if (defaultValue !== undefined && defaultValue !== null && typeof defaultValue !== 'object') {
      return String(defaultValue)
    }
    const examples = effectiveSchema?.examples
    if (Array.isArray(examples) && examples.length > 0 && typeof examples[0] !== 'object') {
      return String(examples[0])
    }
    return ''
  })

  const selectOptions = $derived.by((): SelectOption[] => {
    const opts: SelectOption[] = []
    if (!required && clearable) {
      opts.push({
        value: UNSET_SENTINEL,
        label:
          defaultValue !== undefined && defaultValue !== null
            ? i18n.t('form.defaultOption', { value: String(defaultValue) })
            : i18n.t('form.noneOption'),
      })
    }
    for (const v of allowedValues) {
      const str = String(v)
      opts.push({
        value: str,
        label: str === '' ? i18n.t('form.emptyOption') : str,
      })
    }
    return opts
  })

  const currentSelectValue = $derived.by(() => {
    if (value === undefined || value === null) {
      return !required && clearable ? UNSET_SENTINEL : ''
    }
    return String(value)
  })

  const currentBoolValue = $derived(coerceBooleanValue(value, defaultValue))

  const currentTextValue = $derived(value === undefined || value === null ? '' : String(value))

  function handleSelectChange(next: string) {
    if (next === UNSET_SENTINEL) {
      onChange(undefined)
      return
    }
    if (inputType === 'number' || inputType === 'integer') {
      const num = Number(next)
      onChange(
        Number.isFinite(num) ? (inputType === 'integer' ? Math.trunc(num) : num) : undefined
      )
      return
    }
    onChange(next)
  }

  function handleTextInput(event: Event) {
    const target = event.currentTarget as HTMLInputElement
    const raw = target.value
    if (raw === '') {
      onChange(undefined)
      return
    }
    if (inputType === 'number' || inputType === 'integer') {
      const num = Number(raw)
      if (Number.isFinite(num)) {
        onChange(inputType === 'integer' ? Math.trunc(num) : num)
      }
      return
    }
    onChange(raw)
  }
</script>

{#if inputType === 'boolean'}
  <div class={cn('flex items-start justify-between gap-4 py-1', className)}>
    <div class="min-w-0 space-y-0.5">
      <div class="flex items-center gap-1 text-sm font-medium text-foreground">
        <span>{resolvedLabel}</span>
        {#if required}
          <span class="text-destructive" aria-hidden="true">*</span>
        {/if}
      </div>
      {#if resolvedDescription}
        <p class="text-xs text-muted-foreground">{resolvedDescription}</p>
      {/if}
    </div>
    <Switch
      checked={currentBoolValue}
      {disabled}
      ariaLabel={resolvedLabel}
      onCheckedChange={(checked) => onChange(checked)}
      class="mt-0.5"
    />
  </div>
{:else}
  <div class={cn('space-y-1.5', className)}>
    {#if resolvedLabel}
      <div class="flex items-center gap-1 text-xs font-medium text-foreground">
        <span>{resolvedLabel}</span>
        {#if required}
          <span class="text-destructive" aria-hidden="true">*</span>
        {/if}
      </div>
    {/if}

    {#if isEnumOnly && allowedValues.length > 0}
      <Select
        value={currentSelectValue}
        options={selectOptions}
        placeholder={resolvedPlaceholder || i18n.t('form.selectPlaceholder')}
        {disabled}
        ariaLabel={resolvedLabel}
        onValueChange={handleSelectChange}
      />
    {:else if inputType === 'number' || inputType === 'integer'}
      <Input
        type="number"
        step={inputType === 'integer' ? '1' : 'any'}
        min={effectiveSchema?.minimum}
        max={effectiveSchema?.maximum}
        value={currentTextValue}
        placeholder={resolvedPlaceholder}
        {disabled}
        aria-label={resolvedLabel}
        oninput={handleTextInput}
      />
    {:else if isSecretField}
      <div class="relative flex items-center">
        <Input
          type={revealSecret ? 'text' : 'password'}
          value={currentTextValue}
          placeholder={resolvedPlaceholder}
          {disabled}
          aria-label={resolvedLabel}
          oninput={handleTextInput}
          class="pr-9"
        />
        <button
          type="button"
          onclick={() => {
            revealSecret = !revealSecret
          }}
          class="absolute right-2 inline-flex h-6 w-6 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-accent hover:text-foreground cursor-pointer"
          aria-label={revealSecret ? i18n.t('form.hideSecret') : i18n.t('form.showSecret')}
        >
          {#if revealSecret}
            <EyeOff class="h-3.5 w-3.5" />
          {:else}
            <Eye class="h-3.5 w-3.5" />
          {/if}
        </button>
      </div>
    {:else if suggestionOptions.length > 0}
      <Combobox
        value={currentTextValue}
        options={suggestionOptions}
        allowCustom
        placeholder={resolvedPlaceholder}
        {disabled}
        ariaLabel={resolvedLabel}
        onValueChange={(next) => onChange(next === '' ? undefined : next)}
      />
    {:else}
      <Input
        type="text"
        value={currentTextValue}
        placeholder={resolvedPlaceholder}
        {disabled}
        aria-label={resolvedLabel}
        oninput={handleTextInput}
      />
    {/if}

    {#if resolvedDescription}
      <p class="text-xs text-muted-foreground">{resolvedDescription}</p>
    {/if}
  </div>
{/if}
