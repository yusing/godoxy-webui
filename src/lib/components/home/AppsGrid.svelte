<script lang="ts">
  import type { Component } from 'svelte'
  import { SvelteMap, SvelteSet } from 'svelte/reactivity'
  import { replaceState } from '$app/navigation'
  import { page } from '$app/state'
  import { ExternalLink, Globe, Search, X } from '@lucide/svelte'
  import { i18n } from '@/i18n/index.svelte'
  import type { HealthInfoWithoutDetail, HealthMap, HomepageCategory, HomepageItem } from '@/lib/api'
  import { api, normalizeGoDoxyError } from '@/lib/api-client'
  import CategoryIcon from '@/lib/components/common/CategoryIcon.svelte'
  import { shouldIgnoreGlobalShortcut } from '@/lib/components/shell/shortcuts'
  import { fuzzyMatch } from '@/lib/match'
  import { createPref, type HomeSearchEngine } from '@/lib/persisted.svelte'
  import {
    Button,
    Combobox,
    Dialog,
    DropdownMenu,
    DropdownMenuPrimitive,
    Input,
    Skeleton,
    TabsPrimitive,
    toast,
  } from '@/lib/ui'
  import { cn } from '@/lib/utils'
  import { viewport } from '@/lib/viewport.svelte'
  import { wsManager } from '@/lib/ws-manager.svelte'
  import AppItemCard from './AppItemCard.svelte'

  const CAT_ALL = 'all'
  const CAT_FAVORITES = 'favorites'
  const CAT_HIDDEN = 'hidden'

  const sortMethodPref = createPref('home.sortMethod')
  const homeUiPref = createPref('home.ui')
  const searchEnginePref = createPref('home.searchEngine')

  let rawCategories = $state<HomepageCategory[]>([])
  let healthMap = $state<HealthMap>({})
  let loaded = $state(false)

  let activeCategory = $state<string>(page.url.searchParams.get('cat') || CAT_ALL)
  let query = $state<string>(page.url.searchParams.get('q') || '')
  let activeIndex = $state<number>(-1)
  let favIndicatorDot = $state(false)

  let searchInputEl = $state<HTMLInputElement | null>(null)
  let gridContainerEl = $state<HTMLDivElement | null>(null)
  let columns = $state(3)

  let editDialogOpen = $state(false)
  let editingItem = $state<HomepageItem | null>(null)
  let AppEditDialogComponent = $state<Component<{
    open?: boolean
    item: HomepageItem | null
    categories: string[]
    themeAware: boolean
  }> | null>(null)

  $effect(() => {
    if (editDialogOpen && !AppEditDialogComponent) {
      void import('./AppEditDialog.svelte').then((mod) => {
        AppEditDialogComponent = mod.default
      })
    }
  })

  let newCategoryDialogOpen = $state(false)
  let newCategoryTarget = $state<HomepageItem | null>(null)
  let newCategoryName = $state('')
  let movingCategory = $state(false)

  // Keep state synced when URL changes externally (back/forward)
  $effect(() => {
    const urlCat = page.url.searchParams.get('cat') || CAT_ALL
    const urlQ = page.url.searchParams.get('q') || ''
    if (urlCat !== activeCategory) activeCategory = urlCat
    if (urlQ !== query) query = urlQ
  })

  function syncUrl(nextCat: string, nextQ: string) {
    if (typeof window === 'undefined') return
    const url = new URL(window.location.href)
    if (nextCat && nextCat !== CAT_ALL) {
      url.searchParams.set('cat', nextCat)
    } else {
      url.searchParams.delete('cat')
    }
    if (nextQ.trim()) {
      url.searchParams.set('q', nextQ)
    } else {
      url.searchParams.delete('q')
    }
    const nextHref = `${url.pathname}${url.search}`
    const currentHref = `${window.location.pathname}${window.location.search}`
    if (nextHref !== currentHref) {
      // eslint-disable-next-line svelte/no-navigation-without-resolve
      replaceState(nextHref, {})
    }
  }

  function setCategory(next: string) {
    activeCategory = next
    if (next === CAT_FAVORITES) {
      favIndicatorDot = false
    }
    activeIndex = -1
    syncUrl(next, query)
  }

  function setQuery(next: string) {
    query = next
    activeIndex = next.trim() ? 0 : -1
    syncUrl(activeCategory, next)
  }

  // Subscribe to /homepage/items?sort_method=... and /health
  $effect(() => {
    const sortMethod = sortMethodPref.value
    const subItems = wsManager.subscribe<HomepageCategory[]>({
      endpoint: '/homepage/items',
      query: { sort_method: sortMethod },
      onMessage: (data) => {
        rawCategories = Array.isArray(data) ? data : []
        loaded = true
      },
    })
    return () => {
      subItems.unsubscribe()
    }
  })

  $effect(() => {
    const subHealth = wsManager.subscribe<HealthMap>({
      endpoint: '/health',
      onMessage: (data) => {
        if (data && typeof data === 'object') {
          healthMap = data
        }
      },
    })
    return () => {
      subHealth.unsubscribe()
      sortMethodPref.destroy()
      homeUiPref.destroy()
      searchEnginePref.destroy()
    }
  })

  // ResizeObserver column tracking
  function computeGridColumns(width: number): number {
    if (width >= 960) return 4
    if (width >= 660) return 3
    if (width >= 420) return 2
    return 1
  }

  $effect(() => {
    const el = gridContainerEl
    if (!el || typeof ResizeObserver === 'undefined') return
    columns = computeGridColumns(el.clientWidth)
    const ro = new ResizeObserver((entries) => {
      const entry = entries[0]
      if (entry) columns = computeGridColumns(entry.contentRect.width)
    })
    ro.observe(el)
    return () => ro.disconnect()
  })

  // Flatten items & derive categories safely via Map
  const allItems = $derived.by<HomepageItem[]>(() => {
    const seen = new SvelteMap<string, HomepageItem>()
    for (const cat of rawCategories) {
      for (const item of cat.items ?? []) {
        if (!seen.has(item.alias)) {
          seen.set(item.alias, item)
        }
      }
    }
    return [...seen.values()]
  })

  const visibleItems = $derived(allItems.filter((item) => item.show))
  const favoriteItems = $derived(allItems.filter((item) => item.show && item.favorite))
  const hiddenItems = $derived(allItems.filter((item) => !item.show))

  const userCategoryNames = $derived.by<string[]>(() => {
    const names = new SvelteSet<string>()
    for (const cat of rawCategories) {
      const trimmed = cat.name?.trim()
      if (trimmed && cat.items?.some((i) => i.show)) {
        names.add(trimmed)
      }
    }
    return [...names]
  })

  interface CategoryTabEntry {
    id: string
    label: string
    iconKey: string
  }

  const allCategoryEntries = $derived.by<CategoryTabEntry[]>(() => {
    const list: CategoryTabEntry[] = [
      { id: CAT_ALL, label: i18n.t('home.categories.all'), iconKey: 'all' },
    ]
    if (favoriteItems.length > 0 || activeCategory === CAT_FAVORITES) {
      list.push({ id: CAT_FAVORITES, label: i18n.t('home.categories.favorites'), iconKey: 'favorites' })
    }
    for (const name of userCategoryNames) {
      list.push({ id: name, label: name, iconKey: name })
    }
    if (hiddenItems.length > 0 || activeCategory === CAT_HIDDEN) {
      list.push({ id: CAT_HIDDEN, label: i18n.t('home.categories.hidden'), iconKey: 'hidden' })
    }
    return list
  })

  const primaryTabs = $derived(allCategoryEntries.slice(0, 5))
  const overflowTabs = $derived(allCategoryEntries.slice(5))
  const overflowOptions = $derived(
    overflowTabs.map((t) => ({ value: t.id, label: t.label }))
  )

  // Fallback from Favorites to All when no favorites exist
  $effect(() => {
    if (!loaded) return
    if (activeCategory === CAT_FAVORITES && favoriteItems.length === 0) {
      setCategory(CAT_ALL)
    }
  })

  const categoryFilteredItems = $derived.by<HomepageItem[]>(() => {
    if (activeCategory === CAT_ALL) return visibleItems
    if (activeCategory === CAT_FAVORITES) return favoriteItems
    if (activeCategory === CAT_HIDDEN) return hiddenItems
    return visibleItems.filter((item) => item.category === activeCategory)
  })

  const displayedItems = $derived.by<HomepageItem[]>(() => {
    const q = query.trim()
    if (!q) return categoryFilteredItems
    return categoryFilteredItems.filter((item) => fuzzyMatch(q, item.name || item.alias))
  })

  const shouldSegment = $derived(
    homeUiPref.value.segmentedByCategories &&
      (activeCategory === CAT_ALL || activeCategory === CAT_FAVORITES)
  )

  interface ItemGroup {
    category: string
    items: { item: HomepageItem; flatIndex: number }[]
  }

  const segmentedGroups = $derived.by<ItemGroup[]>(() => {
    const map = new SvelteMap<string, { item: HomepageItem; flatIndex: number }[]>()
    displayedItems.forEach((item, idx) => {
      const cat = item.category?.trim() || i18n.t('home.categories.uncategorized')
      const arr = map.get(cat) ?? []
      arr.push({ item, flatIndex: idx })
      map.set(cat, arr)
    })
    return [...map.entries()].map(([category, items]) => ({ category, items }))
  })

  const healthByAlias = $derived.by(() => {
    const map = new SvelteMap<string, HealthInfoWithoutDetail>()
    for (const [alias, info] of Object.entries(healthMap)) {
      map.set(alias, info)
    }
    return map
  })

  // Keep activeIndex in bounds
  $effect(() => {
    if (displayedItems.length === 0) {
      activeIndex = -1
    } else if (activeIndex >= displayedItems.length) {
      activeIndex = displayedItems.length - 1
    }
  })

  const showWebSearchFallback = $derived(query.trim().length > 2)

  function openWebSearch(q: string) {
    const encoded = encodeURIComponent(q.trim())
    const url =
      searchEnginePref.value === 'google'
        ? `https://www.google.com/search?q=${encoded}`
        : `https://www.duckduckgo.com/search?q=${encoded}`
    if (typeof window !== 'undefined') {
      window.open(url, '_blank', 'noopener,noreferrer')
    }
  }

  function launchItem(item: HomepageItem) {
    void api.homepage.itemClick({ which: item.alias }).catch(() => {})
    if (typeof window !== 'undefined' && item.url) {
      window.open(item.url, '_blank', 'noopener,noreferrer')
    }
  }

  function handleWindowKeydown(event: KeyboardEvent) {
    if (editDialogOpen || newCategoryDialogOpen) return

    // Alt + ArrowLeft/ArrowRight cycles categories
    if (event.altKey && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
      if (allCategoryEntries.length <= 1) return
      event.preventDefault()
      const idx = allCategoryEntries.findIndex((c) => c.id === activeCategory)
      const current = idx === -1 ? 0 : idx
      const delta = event.key === 'ArrowRight' ? 1 : -1
      const nextIdx = (current + delta + allCategoryEntries.length) % allCategoryEntries.length
      setCategory(allCategoryEntries[nextIdx]!.id)
      return
    }

    if (event.key === 'Escape') {
      if (query || activeIndex !== -1) {
        event.preventDefault()
        setQuery('')
        activeIndex = -1
        searchInputEl?.blur()
      }
      return
    }

    const isSearchFocused =
      typeof document !== 'undefined' && searchInputEl !== null && document.activeElement === searchInputEl

    // Idle A-Z auto-focus searchbox
    if (
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey &&
      event.key.length === 1 &&
      /^[a-zA-Z]$/.test(event.key) &&
      !shouldIgnoreGlobalShortcut(event.target)
    ) {
      searchInputEl?.focus()
      return
    }

    // Arrow & Enter navigation (works both idle and while searchbox is focused)
    if (!isSearchFocused && shouldIgnoreGlobalShortcut(event.target)) {
      return
    }

    if (event.key === 'Enter') {
      if (displayedItems.length === 0 && showWebSearchFallback) {
        event.preventDefault()
        openWebSearch(query)
        return
      }
      if (displayedItems.length > 0 && (activeIndex >= 0 || isSearchFocused)) {
        const target = displayedItems[Math.max(0, activeIndex)]
        if (target) {
          event.preventDefault()
          launchItem(target)
        }
      }
      return
    }

    if (displayedItems.length === 0) return

    if (event.key === 'ArrowRight') {
      if (isSearchFocused && searchInputEl && searchInputEl.selectionStart !== searchInputEl.value.length) {
        return
      }
      event.preventDefault()
      activeIndex = activeIndex < 0 ? 0 : Math.min(displayedItems.length - 1, activeIndex + 1)
    } else if (event.key === 'ArrowLeft') {
      if (isSearchFocused && searchInputEl && searchInputEl.selectionStart !== 0) {
        return
      }
      event.preventDefault()
      activeIndex = activeIndex <= 0 ? 0 : activeIndex - 1
    } else if (event.key === 'ArrowDown') {
      event.preventDefault()
      activeIndex =
        activeIndex < 0 ? 0 : Math.min(displayedItems.length - 1, activeIndex + columns)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      activeIndex = activeIndex < 0 ? 0 : Math.max(0, activeIndex - columns)
    }
  }

  $effect(() => {
    if (typeof window === 'undefined') return
    window.addEventListener('keydown', handleWindowKeydown)
    return () => {
      window.removeEventListener('keydown', handleWindowKeydown)
    }
  })

  async function handleMoveToCategory(item: HomepageItem, nextCategory: string) {
    try {
      await api.homepage.setItem({
        which: item.alias,
        value: {
          name: item.name,
          category: nextCategory,
          description: item.description,
          icon: item.icon,
          url: item.url,
          show: true,
          favorite: item.favorite,
          widget_config: item.widget_config ?? undefined,
        },
      })
      if (!item.show) {
        await api.homepage.setItemVisible({ which: [item.alias], value: true })
      }
      toast.success(i18n.t('home.actions.movedCategory', { category: nextCategory }))
    } catch (err) {
      toast.error(normalizeGoDoxyError(err).message)
    }
  }

  async function handleToggleVisible(item: HomepageItem) {
    const nextShow = !item.show
    try {
      await api.homepage.setItemVisible({ which: [item.alias], value: nextShow })
      toast.success(nextShow ? i18n.t('home.actions.unhidden') : i18n.t('home.actions.hidden'))
    } catch (err) {
      toast.error(normalizeGoDoxyError(err).message)
    }
  }

  async function handleToggleFavorite(item: HomepageItem) {
    const nextFav = !item.favorite
    try {
      await api.homepage.setItemFavorite({ which: [item.alias], value: nextFav })
      if (nextFav && activeCategory !== CAT_FAVORITES) {
        favIndicatorDot = true
      }
      toast.success(
        nextFav ? i18n.t('home.actions.favorited') : i18n.t('home.actions.unfavorited')
      )
    } catch (err) {
      toast.error(normalizeGoDoxyError(err).message)
    }
  }

  async function submitNewCategory(event: SubmitEvent) {
    event.preventDefault()
    const trimmed = newCategoryName.trim()
    if (!newCategoryTarget || !trimmed || movingCategory) return
    movingCategory = true
    try {
      await handleMoveToCategory(newCategoryTarget, trimmed)
      newCategoryDialogOpen = false
      newCategoryName = ''
      newCategoryTarget = null
    } finally {
      movingCategory = false
    }
  }

  function setSearchEngine(engine: HomeSearchEngine) {
    searchEnginePref.value = engine
  }

  const isOverflowActive = $derived(overflowTabs.some((t) => t.id === activeCategory))
</script>

<section class="relative flex min-h-0 flex-1 flex-col gap-3">
  <!-- Toolbar: Category Tabs + Overflow Combobox + Searchbox -->
  <div class="flex flex-wrap items-center gap-2">
    <div class="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
      <TabsPrimitive.Root
        value={isOverflowActive ? '' : activeCategory}
        onValueChange={(val) => {
          if (val) setCategory(val)
        }}
      >
        <TabsPrimitive.List
          class="inline-flex max-w-full flex-wrap items-center gap-1 rounded-lg border border-border bg-muted/70 p-1 text-muted-foreground"
        >
          {#each primaryTabs as tab (tab.id)}
            <TabsPrimitive.Trigger
              value={tab.id}
              class="relative inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-xs"
            >
              <CategoryIcon category={tab.iconKey} class="h-3.5 w-3.5" />
              <span>{tab.label}</span>
              {#if tab.id === CAT_FAVORITES && favIndicatorDot}
                <span
                  aria-hidden="true"
                  class="h-1.5 w-1.5 rounded-full bg-primary"
                ></span>
              {/if}
            </TabsPrimitive.Trigger>
          {/each}
        </TabsPrimitive.List>
      </TabsPrimitive.Root>

      {#if overflowTabs.length > 0}
        <Combobox
          value={isOverflowActive ? activeCategory : ''}
          onValueChange={(val) => {
            if (val) setCategory(val)
          }}
          options={overflowOptions}
          placeholder={i18n.t('home.categories.more')}
          emptyText={i18n.t('home.categories.noMatch')}
          class="w-40"
        />
      {/if}
    </div>

    <!-- Searchbox with Google/DDG fallback picker -->
    <div class="relative flex w-full items-center sm:w-64">
      {#if showWebSearchFallback}
        <DropdownMenu align="start">
          {#snippet trigger({ props })}
            <button
              {...props}
              type="button"
              title={i18n.t('home.search.engineTitle')}
              class="absolute left-2 inline-flex h-6 w-6 items-center justify-center rounded-sm text-primary hover:bg-accent cursor-pointer"
            >
              <Globe class="h-3.5 w-3.5" />
            </button>
          {/snippet}
          <DropdownMenuPrimitive.Item
            onSelect={() => setSearchEngine('duckduckgo')}
            class="flex items-center justify-between gap-2 rounded-sm px-2.5 py-1.5 text-xs outline-none cursor-pointer data-[highlighted]:bg-accent"
          >
            <span>DuckDuckGo</span>
            {#if searchEnginePref.value === 'duckduckgo'}
              <span class="h-1.5 w-1.5 rounded-full bg-primary"></span>
            {/if}
          </DropdownMenuPrimitive.Item>
          <DropdownMenuPrimitive.Item
            onSelect={() => setSearchEngine('google')}
            class="flex items-center justify-between gap-2 rounded-sm px-2.5 py-1.5 text-xs outline-none cursor-pointer data-[highlighted]:bg-accent"
          >
            <span>Google</span>
            {#if searchEnginePref.value === 'google'}
              <span class="h-1.5 w-1.5 rounded-full bg-primary"></span>
            {/if}
          </DropdownMenuPrimitive.Item>
        </DropdownMenu>
      {:else}
        <Search
          class="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-muted-foreground"
        />
      {/if}

      <Input
        bind:ref={searchInputEl}
        value={query}
        oninput={(e) => setQuery(e.currentTarget.value)}
        placeholder={i18n.t('home.search.placeholder')}
        aria-label={i18n.t('home.search.placeholder')}
        class="h-9 pr-8 pl-8 text-xs"
      />

      {#if query}
        <button
          type="button"
          onclick={() => setQuery('')}
          aria-label={i18n.t('home.search.clear')}
          class="absolute right-2 inline-flex h-5 w-5 items-center justify-center rounded-sm text-muted-foreground hover:text-foreground cursor-pointer"
        >
          <X class="h-3.5 w-3.5" />
        </button>
      {/if}
    </div>
  </div>

  <!-- Apps Grid -->
  <div
    bind:this={gridContainerEl}
    class="min-h-0 flex-1 overflow-y-auto pr-0.5 pb-16 lg:pb-12"
  >
    {#if !loaded}
      <div
        class="grid gap-2.5"
        style:grid-template-columns="repeat({columns}, minmax(0, 1fr))"
      >
        {#each [1, 2, 3, 4, 5, 6] as idx (idx)}
          <Skeleton class="h-24 w-full rounded-lg" />
        {/each}
      </div>
    {:else if displayedItems.length === 0}
      <div
        class="flex min-h-48 flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border bg-card/50 p-6 text-center"
      >
        <p class="text-sm text-muted-foreground">
          {query.trim() ? i18n.t('home.empty.noMatches') : i18n.t('home.empty.noApps')}
        </p>
        {#if showWebSearchFallback}
          <Button variant="outline" size="sm" onclick={() => openWebSearch(query)}>
            <ExternalLink class="h-3.5 w-3.5" />
            <span>
              {i18n.t('home.search.webFallback', {
                engine: searchEnginePref.value === 'google' ? 'Google' : 'DuckDuckGo',
                query: query.trim(),
              })}
            </span>
          </Button>
        {/if}
      </div>
    {:else if shouldSegment}
      <div class="space-y-5" role="listbox" aria-label={i18n.t('nav.apps')}>
        {#each segmentedGroups as group (group.category)}
          <div class="space-y-2">
            <div class="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
              <CategoryIcon category={group.category} class="h-3.5 w-3.5" />
              <span>{group.category}</span>
              <span class="font-normal tabular-nums">({group.items.length})</span>
            </div>
            <div
              class="grid gap-2.5"
              style:grid-template-columns="repeat({columns}, minmax(0, 1fr))"
            >
              {#each group.items as entry (entry.item.alias)}
                <AppItemCard
                  item={entry.item}
                  health={healthByAlias.get(entry.item.alias) ?? null}
                  categories={userCategoryNames}
                  active={activeIndex === entry.flatIndex}
                  themeAware={homeUiPref.value.iconThemeAware}
                  showCategoryPill={false}
                  onSelect={() => {
                    activeIndex = entry.flatIndex
                  }}
                  onEdit={(it) => {
                    editingItem = it
                    editDialogOpen = true
                  }}
                  onMoveToCategory={handleMoveToCategory}
                  onRequestNewCategory={(it) => {
                    newCategoryTarget = it
                    newCategoryName = ''
                    newCategoryDialogOpen = true
                  }}
                  onToggleVisible={handleToggleVisible}
                  onToggleFavorite={handleToggleFavorite}
                />
              {/each}
            </div>
          </div>
        {/each}
      </div>
    {:else}
      <div
        role="listbox"
        aria-label={i18n.t('nav.apps')}
        class="grid gap-2.5"
        style:grid-template-columns="repeat({columns}, minmax(0, 1fr))"
      >
        {#each displayedItems as item, idx (item.alias)}
          <AppItemCard
            {item}
            health={healthByAlias.get(item.alias) ?? null}
            categories={userCategoryNames}
            active={activeIndex === idx}
            themeAware={homeUiPref.value.iconThemeAware}
            showCategoryPill={activeCategory === CAT_ALL || activeCategory === CAT_FAVORITES}
            onSelect={() => {
              activeIndex = idx
            }}
            onEdit={(it) => {
              editingItem = it
              editDialogOpen = true
            }}
            onMoveToCategory={handleMoveToCategory}
            onRequestNewCategory={(it) => {
              newCategoryTarget = it
              newCategoryName = ''
              newCategoryDialogOpen = true
            }}
            onToggleVisible={handleToggleVisible}
            onToggleFavorite={handleToggleFavorite}
          />
        {/each}
      </div>
    {/if}
  </div>

  <!-- Dismissible keyboard hints bar on >= lg -->
  {#if viewport.isLg && homeUiPref.value.showKeyboardHints}
    <div
      class="pointer-events-auto absolute right-0 bottom-0 left-0 flex items-center justify-between gap-3 rounded-lg border border-border bg-card/95 px-3 py-1.5 text-[11px] text-muted-foreground shadow-sm backdrop-blur-sm"
    >
      <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span><kbd class="rounded border border-border bg-muted px-1 font-mono">A-Z</kbd> {i18n.t('home.hints.search')}</span>
        <span><kbd class="rounded border border-border bg-muted px-1 font-mono">↑↓←→</kbd> {i18n.t('home.hints.navigate')}</span>
        <span><kbd class="rounded border border-border bg-muted px-1 font-mono">Alt+←→</kbd> {i18n.t('home.hints.categories')}</span>
        <span><kbd class="rounded border border-border bg-muted px-1 font-mono">Enter</kbd> {i18n.t('home.hints.open')}</span>
        <span><kbd class="rounded border border-border bg-muted px-1 font-mono">Esc</kbd> {i18n.t('home.hints.clear')}</span>
      </div>
      <button
        type="button"
        aria-label={i18n.t('home.hints.dismiss')}
        onclick={() => {
          homeUiPref.value = { ...homeUiPref.value, showKeyboardHints: false }
        }}
        class="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-sm text-muted-foreground hover:bg-accent hover:text-foreground cursor-pointer"
      >
        <X class="h-3.5 w-3.5" />
      </button>
    </div>
  {/if}
</section>

{#if AppEditDialogComponent}
  <AppEditDialogComponent
    bind:open={editDialogOpen}
    item={editingItem}
    categories={userCategoryNames}
    themeAware={homeUiPref.value.iconThemeAware}
  />
{/if}

<Dialog
  bind:open={newCategoryDialogOpen}
  title={i18n.t('home.newCategory.title')}
  description={newCategoryTarget ? newCategoryTarget.name || newCategoryTarget.alias : undefined}
>
  <form id="new-category-form" onsubmit={submitNewCategory} class="space-y-3">
    <div class="space-y-1.5">
      <label for="new-category-name" class="text-xs font-medium text-foreground">
        {i18n.t('home.newCategory.label')}
      </label>
      <Input
        id="new-category-name"
        bind:value={newCategoryName}
        placeholder={i18n.t('home.newCategory.placeholder')}
        required
      />
    </div>
  </form>
  {#snippet footer()}
    <Button
      variant="outline"
      size="sm"
      onclick={() => (newCategoryDialogOpen = false)}
      disabled={movingCategory}
    >
      {i18n.t('dirtyGuard.cancel')}
    </Button>
    <Button
      type="submit"
      form="new-category-form"
      size="sm"
      disabled={!newCategoryName.trim() || movingCategory}
    >
      {i18n.t('home.newCategory.confirm')}
    </Button>
  {/snippet}
</Dialog>

