<script lang="ts">
  import {
    FileCode2,
    FilePlus2,
    FolderCog,
    Layers,
    Search,
  } from '@lucide/svelte'
  import { i18n } from '@/i18n/index.svelte'
  import type { ConfigFileRef, ConfigFileType } from '@/lib/config-session.svelte'
  import { Badge, Button, Input, Popover, RadioGroup, Tooltip, type RadioOption } from '@/lib/ui'
  import { cn } from '@/lib/utils'
  import {
    sectionHasChanges,
    validateNewConfigFilename,
    type ConfigSectionMeta,
  } from './config-helpers'

  export type FileListMap = Record<ConfigFileType, string[]>

  interface Props {
    activeFile: ConfigFileRef
    files: FileListMap
    sections: readonly ConfigSectionMeta[]
    activeSection: string
    changedPaths: string[]
    isDirty?: boolean
    isSaving?: boolean
    saveJustSucceeded?: boolean
    isLoading?: boolean
    onSelectSection: (sectionId: string) => void
    onSelectFile: (type: ConfigFileType, filename: string) => void
    onCreateFile: (type: 'provider' | 'middleware', filename: string) => void
    onReload?: () => void
    onOpenDiff?: () => void
    onSave?: () => void
  }

  let {
    activeFile,
    files,
    sections,
    activeSection,
    changedPaths,
    isDirty = false,
    onSelectSection,
    onSelectFile,
    onCreateFile,
  }: Props = $props()

  let searchQuery = $state('')
  let addOpen = $state(false)
  let newFileType = $state<'provider' | 'middleware'>('provider')
  let newFileName = $state('')

  const newFileTypeOptions = $derived<RadioOption[]>([
    { value: 'provider', label: i18n.t('config.fileTypes.provider') },
    { value: 'middleware', label: i18n.t('config.fileTypes.middleware') },
  ])

  const newFileValidation = $derived(
    validateNewConfigFilename(newFileName, files[newFileType] ?? [])
  )

  const newFileErrorText = $derived.by(() => {
    if (!newFileName.trim()) return ''
    if (newFileValidation === 'invalid') return i18n.t('config.addFile.invalidName')
    if (newFileValidation === 'duplicate') return i18n.t('config.addFile.duplicateName')
    return ''
  })

  const filteredGroups = $derived.by(() => {
    const q = searchQuery.trim().toLowerCase()
    const order: ConfigFileType[] = ['config', 'provider', 'middleware']
    return order.map((type) => {
      const baseList = files[type] ?? []
      const withUnsaved =
        activeFile.isNewFile &&
        activeFile.type === type &&
        activeFile.filename &&
        !baseList.includes(activeFile.filename)
          ? [activeFile.filename, ...baseList]
          : baseList
      const matched = q ? withUnsaved.filter((f) => f.toLowerCase().includes(q)) : withUnsaved
      return { type, files: matched }
    })
  })

  function handleCreateSubmit(event: SubmitEvent) {
    event.preventDefault()
    if (newFileValidation !== null) return
    const target = `${newFileName.trim()}.yml`
    const targetType = newFileType
    addOpen = false
    newFileName = ''
    onCreateFile(targetType, target)
  }
</script>

<div class="flex h-full min-h-0 flex-col">
  <!-- Toolbar -->
  <div class="flex flex-wrap items-center gap-1 border-b border-border p-2.5">
    <Popover bind:open={addOpen} align="start">
      {#snippet trigger({ props })}
        <Tooltip text={i18n.t('config.addFile.trigger')}>
          {#snippet children({ props: tipProps })}
            <Button
              {...props}
              {...tipProps}
              variant="outline"
              size="icon-sm"
              aria-label={i18n.t('config.addFile.trigger')}
            >
              <FilePlus2 class="h-3.5 w-3.5" />
            </Button>
          {/snippet}
        </Tooltip>
      {/snippet}
      <form onsubmit={handleCreateSubmit} class="space-y-3">
        <div class="text-xs font-semibold text-foreground">{i18n.t('config.addFile.title')}</div>
        <RadioGroup
          value={newFileType}
          options={newFileTypeOptions}
          orientation="horizontal"
          onValueChange={(v) => {
            if (v === 'provider' || v === 'middleware') newFileType = v
          }}
        />
        <div class="space-y-1">
          <div class="flex items-center gap-1">
            <Input
              bind:value={newFileName}
              placeholder={i18n.t('config.addFile.placeholder')}
              aria-label={i18n.t('config.addFile.placeholder')}
              class="h-8 font-mono text-xs"
            />
            <span class="shrink-0 font-mono text-xs text-muted-foreground">.yml</span>
          </div>
          {#if newFileErrorText}
            <p class="text-[11px] text-destructive">{newFileErrorText}</p>
          {/if}
        </div>
        <div class="flex justify-end gap-1.5">
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onclick={() => {
              addOpen = false
            }}
          >
            {i18n.t('dirtyGuard.cancel')}
          </Button>
          <Button type="submit" size="xs" disabled={newFileValidation !== null}>
            {i18n.t('config.addFile.create')}
          </Button>
        </div>
      </form>
    </Popover>
  </div>

  <div class="min-h-0 flex-1 overflow-y-auto p-2.5 space-y-4">
    <!-- Active file sections -->
    <div class="space-y-1">
      <div class="px-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
        {i18n.t('config.sectionsHeading')}
      </div>
      <div class="space-y-0.5">
        {#each sections as sec (sec.id)}
          {@const active = activeSection === sec.id}
          {@const dirty = sectionHasChanges(changedPaths, sec.diffPaths)}
          <button
            type="button"
            onclick={() => onSelectSection(sec.id)}
            aria-current={active ? 'location' : undefined}
            class={cn(
              'flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-xs font-medium transition-colors cursor-pointer',
              active
                ? 'bg-secondary text-secondary-foreground'
                : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
            )}
          >
            <span class="truncate">{i18n.t(`${sec.i18nKey}.title`)}</span>
            {#if dirty}
              <span
                class="h-1.5 w-1.5 shrink-0 rounded-full bg-primary"
                title={i18n.t('config.unsavedChanges')}
              ></span>
            {/if}
          </button>
        {/each}
      </div>
    </div>

    <!-- File Browser -->
    <div class="space-y-2 border-t border-border pt-3">
      <div class="px-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
        {i18n.t('config.filesHeading')}
      </div>
      <div class="relative">
        <Search
          class="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          bind:value={searchQuery}
          placeholder={i18n.t('config.searchFiles')}
          aria-label={i18n.t('config.searchFiles')}
          class="h-8 pl-8 text-xs"
        />
      </div>

      <div class="space-y-3">
        {#each filteredGroups as group (group.type)}
          <div class="space-y-0.5">
            <div class="flex items-center gap-1.5 px-2 py-1 text-[11px] font-medium text-muted-foreground">
              {#if group.type === 'config'}
                <FolderCog class="h-3.5 w-3.5" />
              {:else if group.type === 'provider'}
                <FileCode2 class="h-3.5 w-3.5" />
              {:else}
                <Layers class="h-3.5 w-3.5" />
              {/if}
              <span>{i18n.t(`config.fileTypes.${group.type}`)}</span>
              <Badge variant="outline" class="ml-auto px-1.5 py-0 text-[10px]">
                {group.files.length}
              </Badge>
            </div>
            {#if group.files.length === 0}
              <div class="px-2.5 py-1 text-[11px] text-muted-foreground/70">
                {i18n.t('config.noFiles')}
              </div>
            {:else}
              {#each group.files as fname (fname)}
                {@const isCurrent = activeFile.type === group.type && activeFile.filename === fname}
                {@const isUnsavedNew =
                  isCurrent && activeFile.isNewFile && !(files[group.type] ?? []).includes(fname)}
                <button
                  type="button"
                  onclick={() => onSelectFile(group.type, fname)}
                  aria-current={isCurrent ? 'page' : undefined}
                  class={cn(
                    'flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left font-mono text-xs transition-colors cursor-pointer',
                    isCurrent
                      ? 'bg-secondary font-medium text-secondary-foreground'
                      : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                  )}
                >
                  <span class="truncate">{fname}</span>
                  <span class="flex shrink-0 items-center gap-1.5">
                    {#if isUnsavedNew}
                      <Badge variant="secondary" class="px-1 py-0 text-[10px]">
                        {i18n.t('config.newFileBadge')}
                      </Badge>
                    {/if}
                    {#if isCurrent && isDirty}
                      <span class="h-1.5 w-1.5 rounded-full bg-primary"></span>
                    {/if}
                  </span>
                </button>
              {/each}
            {/if}
          </div>
        {/each}
      </div>
    </div>
  </div>
</div>
