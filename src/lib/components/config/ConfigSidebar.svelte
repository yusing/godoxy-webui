<script lang="ts">
  import {
    Bell,
    Brain,
    FileCode2,
    FolderCog,
    Globe,
    Key,
    Layers,
    Link,
    Plus,
    Route,
    Search,
    Server,
    Settings,
    Shield,
    SlidersHorizontal,
  } from '@lucide/svelte'
  import type { Component } from 'svelte'
  import { i18n } from '@/i18n/index.svelte'
  import type { ConfigFileRef, ConfigFileType } from '@/lib/config-session.svelte'
  import { Badge, Input } from '@/lib/ui'
  import { cn } from '@/lib/utils'
  import { sectionHasChanges, type ConfigSectionMeta } from './config-helpers'

  export type FileListMap = Record<ConfigFileType, string[]>

  interface Props {
    activeFile: ConfigFileRef
    files: FileListMap
    sections: readonly ConfigSectionMeta[]
    activeSection: string
    changedPaths: string[]
    isDirty?: boolean
    onSelectSection: (sectionId: string) => void
    onSelectFile: (type: ConfigFileType, filename: string) => void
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
  }: Props = $props()

  // Section icons match the previous webui's config editor sidebar.
  const SECTION_ICONS: Record<string, Component> = {
    autocert: Shield,
    'access-control': Key,
    entrypoint: Globe,
    'route-providers': Route,
    proxmox: Server,
    maxmind: Brain,
    notifications: Bell,
    'match-domains': Link,
    'default-values': Settings,
    'route-list': Route,
    'new-route': Plus,
    'middleware-list': SlidersHorizontal,
  }

  let searchQuery = $state('')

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
</script>

<div class="flex h-full min-h-0 flex-col">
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
            <span class="flex min-w-0 items-center gap-2">
              {#if SECTION_ICONS[sec.id]}
                {@const Icon = SECTION_ICONS[sec.id]}
                <Icon class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {/if}
              <span class="truncate">{i18n.t(`${sec.i18nKey}.title`)}</span>
            </span>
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
