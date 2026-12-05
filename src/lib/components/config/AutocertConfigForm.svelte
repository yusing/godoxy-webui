<script lang="ts">
  import { Plus, Trash2 } from '@lucide/svelte'
  import { i18n } from '@/i18n/index.svelte'
  import { MapInput, isPlainRecord } from '@/lib/components/form'
  import { Button, Select, type SelectOption } from '@/lib/ui'
  import type { JSONSchema } from '@/types/schema'
  // oxlint-disable-next-line import/no-self-import
  import AutocertConfigFormSelf from './AutocertConfigForm.svelte'
  import {
    getAutocertProviderBranch,
    getAutocertProviders,
    switchAutocertProvider,
  } from './config-helpers'

  interface Props {
    autocertSchema: JSONSchema | null | undefined
    value?: Record<string, unknown>
    allowExtra?: boolean
    disabled?: boolean
    onChange: (next: Record<string, unknown> | undefined) => void
  }

  let {
    autocertSchema,
    value,
    allowExtra = true,
    disabled = false,
    onChange,
  }: Props = $props()

  const recordVal = $derived<Record<string, unknown>>(isPlainRecord(value) ? value : {})
  const currentProvider = $derived(
    typeof recordVal.provider === 'string' && recordVal.provider.length > 0
      ? recordVal.provider
      : 'local'
  )

  const providers = $derived(getAutocertProviders(autocertSchema))
  const providerOptions = $derived<SelectOption[]>(
    providers.map((p) => ({ value: p, label: p }))
  )
  const branchSchema = $derived(getAutocertProviderBranch(autocertSchema, currentProvider))

  const extraList = $derived<Record<string, unknown>[]>(
    Array.isArray(recordVal.extra)
      ? recordVal.extra.filter((item): item is Record<string, unknown> => isPlainRecord(item))
      : []
  )

  function handleProviderChange(nextProvider: string) {
    const updated = switchAutocertProvider(recordVal, nextProvider)
    onChange(updated)
  }

  function handleBranchFieldsChange(nextMap: Record<string, unknown> | undefined) {
    const merged: Record<string, unknown> = {
      ...nextMap,
      provider: currentProvider,
    }
    if (allowExtra && extraList.length > 0) {
      merged.extra = extraList
    }
    onChange(merged)
  }

  function updateExtraList(nextExtra: Record<string, unknown>[]) {
    const merged: Record<string, unknown> = {
      ...recordVal,
      provider: currentProvider,
    }
    if (nextExtra.length > 0) {
      merged.extra = nextExtra
    } else {
      delete merged.extra
    }
    onChange(merged)
  }

  function addExtraCert() {
    updateExtraList([...extraList, { provider: 'local' }])
  }

  function updateExtraCert(index: number, nextItem: Record<string, unknown> | undefined) {
    const next = [...extraList]
    next[index] = nextItem ?? { provider: 'local' }
    updateExtraList(next)
  }

  function removeExtraCert(index: number) {
    updateExtraList(extraList.filter((_, i) => i !== index))
  }
</script>

<div class="space-y-4">
  <div class="space-y-1.5">
    <div class="text-xs font-medium text-foreground">
      {i18n.t('config.autocert.provider')}
    </div>
    <Select
      value={currentProvider}
      options={providerOptions}
      {disabled}
      ariaLabel={i18n.t('config.autocert.provider')}
      onValueChange={handleProviderChange}
    />
  </div>

  {#if branchSchema}
    <MapInput
      schema={branchSchema}
      value={recordVal}
      omitKeys={['provider', 'extra']}
      hideUnknown
      setUndefinedWhenEmpty={false}
      {disabled}
      onChange={handleBranchFieldsChange}
    />
  {/if}

  {#if allowExtra}
    <div class="space-y-3 border-t border-border/70 pt-4">
      <div class="flex items-center justify-between gap-2">
        <div>
          <div class="text-xs font-semibold text-foreground">
            {i18n.t('config.autocert.extraCerts')}
          </div>
          <p class="text-xs text-muted-foreground">
            {i18n.t('config.autocert.extraCertsDesc')}
          </p>
        </div>
        <Button variant="outline" size="xs" {disabled} onclick={addExtraCert}>
          <Plus class="h-3.5 w-3.5" />
          <span>{i18n.t('config.autocert.addExtra')}</span>
        </Button>
      </div>

      {#if extraList.length > 0}
        <div class="space-y-3 pl-3 border-l-2 border-border">
          {#each extraList as extraCert, idx (idx)}
            <div class="space-y-3 rounded-lg border border-border bg-muted/20 p-3.5">
              <div class="flex items-center justify-between gap-2">
                <span class="text-xs font-semibold text-foreground">
                  {i18n.t('config.autocert.extraCertItem', { index: idx + 1 })}
                </span>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  {disabled}
                  aria-label={i18n.t('form.removeItem')}
                  onclick={() => removeExtraCert(idx)}
                  class="h-6 w-6 text-muted-foreground hover:text-destructive"
                >
                  <Trash2 class="h-3.5 w-3.5" />
                </Button>
              </div>
              <AutocertConfigFormSelf
                {autocertSchema}
                value={extraCert}
                allowExtra={false}
                {disabled}
                onChange={(next) => updateExtraCert(idx, next)}
              />
            </div>
          {/each}
        </div>
      {/if}
    </div>
  {/if}
</div>
