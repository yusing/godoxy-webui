<script lang="ts">
  import { Plus, Trash2 } from '@lucide/svelte'
  import { i18n } from '@/i18n/index.svelte'
  import { Button, Input } from '@/lib/ui'
  import type { KeyValueRow } from './presets'

  interface Props {
    label: string
    rows: KeyValueRow[]
    onChange: (next: KeyValueRow[]) => void
    keyPlaceholder?: string
    valuePlaceholder?: string
  }

  let {
    label,
    rows,
    onChange,
    keyPlaceholder = 'Key',
    valuePlaceholder = 'Value',
  }: Props = $props()

  function addRow() {
    onChange([...rows, { key: '', value: '' }])
  }

  function updateRow(index: number, field: 'key' | 'value', nextVal: string) {
    const next = rows.map((row, idx) => (idx === index ? { ...row, [field]: nextVal } : row))
    onChange(next)
  }

  function removeRow(index: number) {
    onChange(rows.filter((_, idx) => idx !== index))
  }
</script>

<div class="space-y-2">
  <div class="flex items-center justify-between gap-2">
    <span class="text-xs font-medium text-foreground">{label}</span>
    <Button variant="outline" size="xs" onclick={addRow}>
      <Plus class="h-3 w-3" />
      {i18n.t('playground.addEntry')}
    </Button>
  </div>

  {#if rows.length === 0}
    <p class="rounded-md border border-dashed border-border px-3 py-2 text-xs text-muted-foreground">
      {i18n.t('playground.emptyEntries')}
    </p>
  {:else}
    <div class="space-y-1.5">
      {#each rows as row, index (index)}
        <div class="flex items-center gap-1.5">
          <Input
            value={row.key}
            oninput={(e) => updateRow(index, 'key', e.currentTarget.value)}
            placeholder={keyPlaceholder}
            class="h-8 flex-1 font-mono text-xs"
          />
          <Input
            value={row.value}
            oninput={(e) => updateRow(index, 'value', e.currentTarget.value)}
            placeholder={valuePlaceholder}
            class="h-8 flex-1 font-mono text-xs"
          />
          <Button
            variant="ghost"
            size="icon-sm"
            onclick={() => removeRow(index)}
            aria-label={i18n.t('playground.removeEntry')}
            class="shrink-0 text-muted-foreground hover:text-destructive"
          >
            <Trash2 class="h-3.5 w-3.5" />
          </Button>
        </div>
      {/each}
    </div>
  {/if}
</div>
