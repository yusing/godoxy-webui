<script lang="ts">
  import { i18n } from '@/i18n/index.svelte'
  import type { HomepageItem, HomepageItemConfig } from '@/lib/api'
  import { api, normalizeGoDoxyError } from '@/lib/api-client'
  import AppIcon from '@/lib/components/common/AppIcon.svelte'
  import { isValidIconUrl } from '@/lib/match'
  import { Button, Combobox, Dialog, Input, Textarea, toast, type ComboboxOption } from '@/lib/ui'
  import IconSearchField from './IconSearchField.svelte'

  interface Props {
    open?: boolean
    item: HomepageItem | null
    categories?: string[]
    themeAware?: boolean
    onOptimisticSave?: (alias: string, patch: Partial<HomepageItem>) => () => void
    onSaved?: () => void
  }

  let {
    open = $bindable(false),
    item,
    categories = [],
    themeAware = false,
    onOptimisticSave,
    onSaved,
  }: Props = $props()

  let name = $state('')
  let category = $state('')
  let description = $state('')
  let icon = $state('')
  let saving = $state(false)

  $effect(() => {
    if (open && item) {
      name = item.name || ''
      category = item.category || ''
      description = item.description || ''
      icon = item.icon || ''
    }
  })

  const iconInvalid = $derived(icon.trim().length > 0 && !isValidIconUrl(icon.trim()))
  const categoryOptions = $derived<ComboboxOption[]>(
    categories.map((cat) => ({ value: cat, label: cat }))
  )

  async function handleSave(event: SubmitEvent) {
    event.preventDefault()
    if (!item || iconInvalid || saving) return

    const nextName = name.trim()
    const nextCategory = category.trim()
    const nextDescription = description.trim()
    const nextIcon = icon.trim()

    saving = true
    const rollback = onOptimisticSave?.(item.alias, {
      name: nextName || item.alias,
      category: nextCategory,
      description: nextDescription,
      icon: nextIcon,
      show: item.show,
    })

    try {
      await api.homepage.setItem({
        which: item.alias,
        value: {
          name: nextName,
          category: nextCategory,
          description: nextDescription,
          ...(nextIcon ? { icon: nextIcon } : {}),
          url: item.url,
          show: item.show,
          favorite: item.favorite,
          widget_config: item.widget_config ?? undefined,
        } as HomepageItemConfig,
      })
      toast.success(i18n.t('home.edit.saved'))
      open = false
      onSaved?.()
    } catch (err) {
      rollback?.()
      toast.error(normalizeGoDoxyError(err, i18n.t('home.edit.saveFailed')).message)
    } finally {
      saving = false
    }
  }
</script>

<Dialog
  bind:open
  title={i18n.t('home.edit.title')}
  description={item ? item.alias : undefined}
>
  {#if item}
    <form id="app-edit-form" onsubmit={handleSave} class="space-y-4">
      <div class="flex items-center gap-3 rounded-md border border-border bg-muted/40 p-3">
        <AppIcon
          alias={item.alias}
          url={icon.trim() && !iconInvalid ? icon.trim() : undefined}
          name={name || item.alias}
          size={36}
          {themeAware}
        />
        <div class="min-w-0 flex-1">
          <div class="truncate text-sm font-semibold text-foreground">
            {name.trim() || item.alias}
          </div>
          <div class="truncate font-mono text-xs text-muted-foreground">{item.url}</div>
        </div>
      </div>

      <div class="space-y-1.5">
        <label for="app-edit-name" class="text-xs font-medium text-foreground">
          {i18n.t('home.edit.name')}
        </label>
        <Input
          id="app-edit-name"
          bind:value={name}
          placeholder={item.alias}
        />
      </div>

      <div class="space-y-1.5">
        <label for="app-edit-category" class="text-xs font-medium text-foreground">
          {i18n.t('home.edit.category')}
        </label>
        <Combobox
          id="app-edit-category"
          bind:value={category}
          options={categoryOptions}
          allowCustom
          placeholder={i18n.t('home.edit.categoryPlaceholder')}
        />
      </div>

      <div class="space-y-1.5">
        <label for="app-edit-description" class="text-xs font-medium text-foreground">
          {i18n.t('home.edit.description')}
        </label>
        <Textarea
          id="app-edit-description"
          bind:value={description}
          rows={2}
          placeholder={i18n.t('home.edit.descriptionPlaceholder')}
        />
      </div>

      <div class="space-y-1.5">
        <label for="app-edit-icon" class="text-xs font-medium text-foreground">
          {i18n.t('home.edit.icon')}
        </label>
        <IconSearchField
          id="app-edit-icon"
          bind:value={icon}
          defaultKeyword={item.name || item.alias}
          {open}
          {themeAware}
        />
      </div>
    </form>
  {/if}

  {#snippet footer()}
    <Button variant="outline" size="sm" onclick={() => (open = false)} disabled={saving}>
      {i18n.t('dirtyGuard.cancel')}
    </Button>
    <Button
      type="submit"
      form="app-edit-form"
      size="sm"
      disabled={!item || iconInvalid || saving}
    >
      {saving ? i18n.t('dirtyGuard.saving') : i18n.t('home.edit.save')}
    </Button>
  {/snippet}
</Dialog>

