<script lang="ts">
  import { type Component, untrack } from 'svelte'
  import { SvelteMap, SvelteSet } from 'svelte/reactivity'
  import { replaceState } from '$app/navigation'
  import { page } from '$app/state'
  import { ExternalLink, Search, X } from '@lucide/svelte'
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
  const RESERVED_CATEGORIES = new Set([CAT_ALL, CAT_FAVORITES, CAT_HIDDEN])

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
  let urlSyncTimer: ReturnType<typeof setTimeout> | null = null

  // Keep state synced when URL changes externally (back/forward)
  $effect(() => {
    const search = page.url.search
    const params = new URLSearchParams(search)
    const urlCat = params.get('cat') || CAT_ALL
    const urlQ = params.get('q') || ''
    untrack(() => {
      if (urlCat !== activeCategory) activeCategory = urlCat
      if (urlQ !== query && !urlSyncTimer) query = urlQ
    })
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
    if (urlSyncTimer) {
      clearTimeout(urlSyncTimer)
      urlSyncTimer = null
    }
    syncUrl(next, query)
  }

  function setQuery(next: string) {
    query = next
    activeIndex = next.trim() ? 0 : -1
    if (urlSyncTimer) clearTimeout(urlSyncTimer)
    const cat = activeCategory
    urlSyncTimer = setTimeout(() => {
      urlSyncTimer = null
      syncUrl(cat, next)
    }, 150)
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
      if (urlSyncTimer) {
        clearTimeout(urlSyncTimer)
        urlSyncTimer = null
      }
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
  const favoriteItems = $derived.by<HomepageItem[]>(() => {
    const favCatAliases = new SvelteSet<string>()
    for (const cat of rawCategories) {
      if (cat.name?.trim().toLowerCase() === CAT_FAVORITES) {
        for (const item of cat.items ?? []) {
          favCatAliases.add(item.alias)
        }
      }
    }
    return allItems.filter((item) => item.show && (item.favorite || favCatAliases.has(item.alias)))
  })
  const hiddenItems = $derived(allItems.filter((item) => !item.show))

  const userCategoryNames = $derived.by<string[]>(() => {
    const names = new SvelteSet<string>()
    for (const cat of rawCategories) {
      const trimmed = cat.name?.trim()
      if (trimmed && !RESERVED_CATEGORIES.has(trimmed.toLowerCase()) && cat.items?.some((i) => i.show)) {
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
      { id: CAT_FAVORITES, label: i18n.t('home.categories.favorites'), iconKey: 'favorites' },
      { id: CAT_ALL, label: i18n.t('home.categories.all'), iconKey: 'all' },
    ]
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
              class="absolute left-1.5 inline-flex h-6 w-6 items-center justify-center rounded-sm hover:bg-accent cursor-pointer"
            >
              {#if searchEnginePref.value === 'google'}
                <svg viewBox="0 0 24 24" class="h-4 w-4" aria-hidden="true">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                </svg>
              {:else}
                <svg viewBox="0 0 24 24" class="h-4 w-4" aria-hidden="true">
                  <circle cx="12" cy="12" r="11" fill="#DE5833" />
                  <path fill="#FFF" d="M9.6 6.2c-2.2.2-3.7 1.8-3.5 4.2.1 1.8.8 4.4 1.3 6.4.4 1.3 1.7 2.1 3.2 2.1 2.2 0 4.5-1.2 4.7-3.4.1-1.1-.4-1.7-1.1-2 .8-.4 2.1-.6 3.1-.3.8.2 1.4-.3 1.3-1-.2-1-1.6-1.7-3.2-1.7-.3-2.5-2.4-4.5-5.8-4.3z" />
                  <circle cx="9.2" cy="10.4" r="1" fill="#2A5B84" />
                  <circle cx="12.2" cy="10.1" r="1" fill="#2A5B84" />
                  <path fill="#F4B400" d="M13.5 11.7c1.6-.2 3.8.2 4.2 1.2.2.6-.5 1.1-1.7 1.1-1.4 0-2.7-.5-3-1.2-.2-.5 0-1 .5-1.1z" />
                  <path fill="#65BC46" d="M8.6 15.8l2.5 1.1 2.5-1.1-.7 2.2-1.8-.9-1.8.9z" />
                </svg>
              {/if}
            </button>
          {/snippet}
          <DropdownMenuPrimitive.Item
            onSelect={() => setSearchEngine('duckduckgo')}
            class="flex items-center justify-between gap-2 rounded-sm px-2.5 py-1.5 text-xs outline-none cursor-pointer data-[highlighted]:bg-accent"
          >
            <span class="inline-flex items-center gap-2">
              <svg viewBox="0 0 24 24" class="h-3.5 w-3.5 shrink-0" aria-hidden="true">
                <circle cx="12" cy="12" r="11" fill="#DE5833" />
                <path fill="#FFF" d="M9.6 6.2c-2.2.2-3.7 1.8-3.5 4.2.1 1.8.8 4.4 1.3 6.4.4 1.3 1.7 2.1 3.2 2.1 2.2 0 4.5-1.2 4.7-3.4.1-1.1-.4-1.7-1.1-2 .8-.4 2.1-.6 3.1-.3.8.2 1.4-.3 1.3-1-.2-1-1.6-1.7-3.2-1.7-.3-2.5-2.4-4.5-5.8-4.3z" />
                <circle cx="9.2" cy="10.4" r="1" fill="#2A5B84" />
                <circle cx="12.2" cy="10.1" r="1" fill="#2A5B84" />
                <path fill="#F4B400" d="M13.5 11.7c1.6-.2 3.8.2 4.2 1.2.2.6-.5 1.1-1.7 1.1-1.4 0-2.7-.5-3-1.2-.2-.5 0-1 .5-1.1z" />
                <path fill="#65BC46" d="M8.6 15.8l2.5 1.1 2.5-1.1-.7 2.2-1.8-.9-1.8.9z" />
              </svg>
              <span>DuckDuckGo</span>
            </span>
            {#if searchEnginePref.value === 'duckduckgo'}
              <span class="h-1.5 w-1.5 rounded-full bg-primary"></span>
            {/if}
          </DropdownMenuPrimitive.Item>
          <DropdownMenuPrimitive.Item
            onSelect={() => setSearchEngine('google')}
            class="flex items-center justify-between gap-2 rounded-sm px-2.5 py-1.5 text-xs outline-none cursor-pointer data-[highlighted]:bg-accent"
          >
            <span class="inline-flex items-center gap-2">
              <svg viewBox="0 0 24 24" class="h-3.5 w-3.5 shrink-0" aria-hidden="true">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
              </svg>
              <span>Google</span>
            </span>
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
        class={cn('h-9 pl-8 text-xs', query ? 'pr-8' : 'pr-11')}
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
      {:else}
        <kbd
          aria-hidden="true"
          class="pointer-events-none absolute right-2 inline-flex items-center rounded border border-border/80 bg-muted/70 px-1.5 py-0.5 font-mono text-[10px] leading-none text-muted-foreground"
        >
          A-Z
        </kbd>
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
    <div class="pointer-events-none absolute inset-x-0 bottom-2 flex justify-center">
      <div
        class="pointer-events-auto inline-flex items-center gap-2.5 rounded-full border border-border/70 bg-card/85 px-3.5 py-1.5 text-[11px] text-muted-foreground shadow-lg backdrop-blur-md"
      >
        <span class="inline-flex items-center gap-1">
          <span class="inline-flex items-center gap-0.5">
            <kbd class="rounded border border-border/80 bg-muted/70 px-1 py-0.5 font-mono text-[10px] text-foreground">↑</kbd>
            <kbd class="rounded border border-border/80 bg-muted/70 px-1 py-0.5 font-mono text-[10px] text-foreground">↓</kbd>
          </span>
          <span>{i18n.t('home.hints.navigate')}</span>
        </span>
        <span class="h-3 w-px bg-border/60" aria-hidden="true"></span>
        <span class="inline-flex items-center gap-1">
          <span class="inline-flex items-center gap-0.5">
            <kbd class="rounded border border-border/80 bg-muted/70 px-1 py-0.5 font-mono text-[10px] text-foreground">←</kbd>
            <kbd class="rounded border border-border/80 bg-muted/70 px-1 py-0.5 font-mono text-[10px] text-foreground">→</kbd>
          </span>
          <span>{i18n.t('home.hints.navigate')}</span>
        </span>
        <span class="h-3 w-px bg-border/60" aria-hidden="true"></span>
        <span class="inline-flex items-center gap-1">
          <kbd class="rounded border border-border/80 bg-muted/70 px-1.5 py-0.5 font-mono text-[10px] text-foreground">Enter</kbd>
          <span>{i18n.t('home.hints.open')}</span>
        </span>
        <span class="h-3 w-px bg-border/60" aria-hidden="true"></span>
        <span class="inline-flex items-center gap-1">
          <kbd class="rounded border border-border/80 bg-muted/70 px-1.5 py-0.5 font-mono text-[10px] text-foreground">Esc</kbd>
          <span>{i18n.t('home.hints.clear')}</span>
        </span>
        <span class="h-3 w-px bg-border/60" aria-hidden="true"></span>
        <span class="inline-flex items-center gap-1">
          <kbd class="rounded border border-border/80 bg-muted/70 px-1.5 py-0.5 font-mono text-[10px] text-foreground">Alt</kbd>
          <span class="text-muted-foreground/70">+</span>
          <span class="inline-flex items-center gap-0.5">
            <kbd class="rounded border border-border/80 bg-muted/70 px-1 py-0.5 font-mono text-[10px] text-foreground">←</kbd>
            <kbd class="rounded border border-border/80 bg-muted/70 px-1 py-0.5 font-mono text-[10px] text-foreground">→</kbd>
          </span>
          <span>{i18n.t('home.hints.categories')}</span>
        </span>
        <span class="h-3 w-px bg-border/60" aria-hidden="true"></span>
        <span class="inline-flex items-center gap-1">
          <kbd class="rounded border border-border/80 bg-muted/70 px-1.5 py-0.5 font-mono text-[10px] text-foreground">A-Z</kbd>
          <span>{i18n.t('home.hints.search')}</span>
        </span>
        <span class="h-3 w-px bg-border/60" aria-hidden="true"></span>
        <button
          type="button"
          aria-label={i18n.t('home.hints.dismiss')}
          onclick={() => {
            homeUiPref.value = { ...homeUiPref.value, showKeyboardHints: false }
          }}
          class="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground cursor-pointer"
        >
          <X class="h-3 w-3" />
        </button>
      </div>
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

