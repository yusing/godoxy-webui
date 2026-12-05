<script lang="ts">
  import { i18n } from '@/i18n/index.svelte'
  import type { HomepageItem } from '@/lib/api'
  import { api, normalizeGoDoxyError } from '@/lib/api-client'
  import AppIcon from '@/lib/components/common/AppIcon.svelte'
  import { isValidIconUrl } from '@/lib/match'
  import { Button, Dialog, Input, Textarea, toast } from '@/lib/ui'
  import IconSearchField from './IconSearchField.svelte'

  interface Props {
    open?: boolean
    item: HomepageItem | null
    categories?: string[]
    themeAware?: boolean
    onSaved?: () => void
  }

  let {
    open = $bindable(false),
    item,
    categories = [],
    themeAware = false,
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

  async function handleSave(event: SubmitEvent) {
    event.preventDefault()
    if (!item || iconInvalid || saving) return

    saving = true
    try {
      await api.homepage.setItem({
        which: item.alias,
        value: {
          name: name.trim(),
          category: category.trim(),
          description: description.trim(),
          icon: icon.trim(),
          url: item.url,
          show: true,
          favorite: item.favorite,
          widget_config: item.widget_config ?? undefined,
        },
      })
      await api.homepage.setItemVisible({
        which: [item.alias],
        value: true,
      })
      toast.success(i18n.t('home.edit.saved'))
      open = false
      onSaved?.()
    } catch (err) {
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
        <Input
          id="app-edit-category"
          bind:value={category}
          list="godoxy-app-categories"
          placeholder={i18n.t('home.edit.categoryPlaceholder')}
        />
        <datalist id="godoxy-app-categories">
          {#each categories as cat (cat)}
            <option value={cat}></option>
          {/each}
        </datalist>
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
        <IconSearchField id="app-edit-icon" bind:value={icon} {themeAware} />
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

