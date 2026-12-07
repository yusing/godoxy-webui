<script lang="ts">
  import { Plus, Trash2 } from '@lucide/svelte'
  import { i18n } from '@/i18n/index.svelte'
  import { Button, Input } from '@/lib/ui'
  import type { KeyValueRow } from './presets'

  interface DraftRow {
    id: number
    key: string
    value: string
  }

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

  let nextRowId = 1
  let draftRows = $state<DraftRow[]>([])
  let lastCommittedSig = $state('')

  function activeRowsSignature(list: KeyValueRow[]): string {
    return JSON.stringify(
      list
        .filter((r) => r.key.trim().length > 0)
        .map((r) => [r.key.trim(), r.value])
    )
  }

  $effect(() => {
    const incomingSig = activeRowsSignature(rows)
    if (incomingSig !== lastCommittedSig) {
      draftRows = rows.map((r) => ({ id: nextRowId++, key: r.key, value: r.value }))
      lastCommittedSig = incomingSig
    }
  })

  function commitRows(nextDrafts: DraftRow[]) {
    draftRows = nextDrafts
    const plain = nextDrafts.map(({ key, value }) => ({ key, value }))
    lastCommittedSig = activeRowsSignature(plain)
    onChange(plain)
  }

  function addRow() {
    draftRows = [...draftRows, { id: nextRowId++, key: '', value: '' }]
  }

  function updateRow(id: number, field: 'key' | 'value', nextVal: string) {
    commitRows(draftRows.map((row) => (row.id === id ? { ...row, [field]: nextVal } : row)))
  }

  function removeRow(id: number) {
    commitRows(draftRows.filter((row) => row.id !== id))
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

  {#if draftRows.length === 0}
    <p class="rounded-md border border-dashed border-border px-3 py-2 text-xs text-muted-foreground">
      {i18n.t('playground.emptyEntries')}
    </p>
  {:else}
    <div class="space-y-1.5">
      {#each draftRows as row (row.id)}
        <div class="flex items-center gap-1.5">
          <Input
            value={row.key}
            oninput={(e) => updateRow(row.id, 'key', e.currentTarget.value)}
            placeholder={keyPlaceholder}
            class="h-8 flex-1 font-mono text-xs"
          />
          <Input
            value={row.value}
            oninput={(e) => updateRow(row.id, 'value', e.currentTarget.value)}
            placeholder={valuePlaceholder}
            class="h-8 flex-1 font-mono text-xs"
          />
          <Button
            variant="ghost"
            size="icon-sm"
            onclick={() => removeRow(row.id)}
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
