<script lang="ts">
  import { type Component, untrack } from 'svelte'
  import { SvelteMap, SvelteSet } from 'svelte/reactivity'
  import { replaceState } from '$app/navigation'
  import { page } from '$app/state'
  import { ExternalLink, Search, X } from '@lucide/svelte'
  import { i18n } from '@/i18n/index.svelte'
  import type {
    HealthInfoWithoutDetail,
    HealthMap,
    HomepageCategory,
    HomepageItem,
    HomepageItemConfig,
  } from '@/lib/api'
  import { api, normalizeGoDoxyError } from '@/lib/api-client'
  import CategoryIcon from '@/lib/components/common/CategoryIcon.svelte'
  import SearchEngineIcon from '@/lib/components/common/SearchEngineIcon.svelte'
  import { isOverlayOpen, shouldIgnoreGlobalShortcut } from '@/lib/components/shell/shortcuts'
  import { fuzzyMatch } from '@/lib/match'
  import { createPref, type HomeSearchEngine } from '@/lib/persisted.svelte'
  import {
    Button,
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
    onOptimisticSave?: (alias: string, patch: Partial<HomepageItem>) => () => void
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
  let dragAlias = $state<string | null>(null)
  let dropTargetAlias = $state<string | null>(null)
  let tabsListEl = $state<HTMLElement | null>(null)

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

  function displayCategoryLabel(name: string): string {
    if (name.trim().toLowerCase() === 'others') {
      return i18n.t('home.categories.others')
    }
    return name
  }

  function findCategoryEntry(nameLower: string): HomepageCategory | undefined {
    return rawCategories.find((c) => c.name?.trim().toLowerCase() === nameLower)
  }

  // Read each category directly from its backend entry to preserve backend sort orders
  const allItems = $derived.by<HomepageItem[]>(() => {
    const allCat = findCategoryEntry(CAT_ALL)
    if (allCat) {
      return allCat.items ?? []
    }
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
    const favCat = findCategoryEntry(CAT_FAVORITES)
    if (favCat) {
      return (favCat.items ?? []).filter((item) => item.show)
    }
    return allItems.filter((item) => item.show && item.favorite)
  })
  const hiddenItems = $derived.by<HomepageItem[]>(() => {
    const hiddenCat = findCategoryEntry(CAT_HIDDEN)
    if (hiddenCat) {
      return hiddenCat.items ?? []
    }
    return allItems.filter((item) => !item.show)
  })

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

  $effect(() => {
    if (!loaded || RESERVED_CATEGORIES.has(activeCategory)) return
    if (!userCategoryNames.includes(activeCategory)) {
      activeCategory = CAT_ALL
      syncUrl(CAT_ALL, query)
    }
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
      list.push({ id: name, label: displayCategoryLabel(name), iconKey: name })
    }
    if (hiddenItems.length > 0 || activeCategory === CAT_HIDDEN) {
      list.push({ id: CAT_HIDDEN, label: i18n.t('home.categories.hidden'), iconKey: 'hidden' })
    }
    return list
  })

  const categoryFilteredItems = $derived.by<HomepageItem[]>(() => {
    if (activeCategory === CAT_ALL) return visibleItems
    if (activeCategory === CAT_FAVORITES) return favoriteItems
    if (activeCategory === CAT_HIDDEN) return hiddenItems
    const userCat = rawCategories.find((c) => c.name?.trim() === activeCategory)
    if (userCat) {
      return (userCat.items ?? []).filter((item) => item.show)
    }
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
    const map = new SvelteMap<string, HomepageItem[]>()
    for (const item of displayedItems) {
      const rawCat = item.category?.trim()
      const cat = rawCat ? displayCategoryLabel(rawCat) : i18n.t('home.categories.uncategorized')
      const arr = map.get(cat) ?? []
      arr.push(item)
      map.set(cat, arr)
    }
    let runningIndex = 0
    return [...map.entries()].map(([category, items]) => ({
      category,
      items: items.map((item) => ({ item, flatIndex: runningIndex++ })),
    }))
  })

  const navigableItems = $derived<HomepageItem[]>(
    shouldSegment
      ? segmentedGroups.flatMap((g) => g.items.map((entry) => entry.item))
      : displayedItems
  )

  function moveSegmentedVertical(currentIndex: number, deltaRow: 1 | -1): number {
    if (currentIndex < 0) return 0
    let groupStart = 0
    for (let gIdx = 0; gIdx < segmentedGroups.length; gIdx += 1) {
      const group = segmentedGroups[gIdx]!
      const groupLen = group.items.length
      const groupEnd = groupStart + groupLen - 1
      if (currentIndex >= groupStart && currentIndex <= groupEnd) {
        const localIdx = currentIndex - groupStart
        const col = localIdx % columns
        const nextLocal = localIdx + deltaRow * columns
        if (nextLocal >= 0 && nextLocal < groupLen) {
          return groupStart + nextLocal
        }
        const adjGroup = segmentedGroups[gIdx + deltaRow]
        if (!adjGroup || adjGroup.items.length === 0) {
          return currentIndex
        }
        if (deltaRow > 0) {
          return groupEnd + 1 + Math.min(col, adjGroup.items.length - 1)
        }
        const adjStart = groupStart - adjGroup.items.length
        const lastRowStart = Math.floor((adjGroup.items.length - 1) / columns) * columns
        return adjStart + Math.min(lastRowStart + col, adjGroup.items.length - 1)
      }
      groupStart += groupLen
    }
    return currentIndex
  }

  const healthByAlias = $derived.by(() => {
    const map = new SvelteMap<string, HealthInfoWithoutDetail>()
    for (const [alias, info] of Object.entries(healthMap)) {
      map.set(alias, info)
    }
    return map
  })

  // Keep activeIndex in bounds and scroll active card into view
  $effect(() => {
    if (navigableItems.length === 0) {
      activeIndex = -1
    } else if (activeIndex >= navigableItems.length) {
      activeIndex = navigableItems.length - 1
    }
  })

  $effect(() => {
    const idx = activeIndex
    const container = gridContainerEl
    if (idx < 0 || !container) return
    const target = container.querySelector<HTMLElement>(`[data-app-card-index="${idx}"]`)
    target?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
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
    if (editDialogOpen || newCategoryDialogOpen || isOverlayOpen()) return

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
      if (navigableItems.length === 0 && showWebSearchFallback) {
        event.preventDefault()
        openWebSearch(query)
        return
      }
      if (navigableItems.length > 0 && (activeIndex >= 0 || isSearchFocused)) {
        const target = navigableItems[Math.max(0, activeIndex)]
        if (target) {
          event.preventDefault()
          launchItem(target)
        }
      }
      return
    }

    if (navigableItems.length === 0) return

    if (event.key === 'ArrowRight') {
      if (isSearchFocused && searchInputEl && searchInputEl.selectionStart !== searchInputEl.value.length) {
        return
      }
      event.preventDefault()
      activeIndex = activeIndex < 0 ? 0 : Math.min(navigableItems.length - 1, activeIndex + 1)
    } else if (event.key === 'ArrowLeft') {
      if (isSearchFocused && searchInputEl && searchInputEl.selectionStart !== 0) {
        return
      }
      event.preventDefault()
      activeIndex = activeIndex <= 0 ? 0 : activeIndex - 1
    } else if (event.key === 'ArrowDown') {
      event.preventDefault()
      if (shouldSegment) {
        activeIndex = moveSegmentedVertical(activeIndex, 1)
      } else {
        activeIndex =
          activeIndex < 0 ? 0 : Math.min(navigableItems.length - 1, activeIndex + columns)
      }
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      if (shouldSegment) {
        activeIndex = moveSegmentedVertical(activeIndex, -1)
      } else {
        activeIndex = activeIndex < 0 ? 0 : Math.max(0, activeIndex - columns)
      }
    }
  }

  $effect(() => {
    if (typeof window === 'undefined') return
    window.addEventListener('keydown', handleWindowKeydown)
    return () => {
      window.removeEventListener('keydown', handleWindowKeydown)
    }
  })

  function applyOptimisticItemUpdate(
    alias: string,
    patch: Partial<HomepageItem>
  ): () => void {
    const snapshot = structuredClone($state.snapshot(rawCategories)) as HomepageCategory[]
    const baseItem = allItems.find((i) => i.alias === alias)
    if (!baseItem) {
      return () => {
        rawCategories = snapshot
      }
    }

    const updatedItem: HomepageItem = { ...baseItem, ...patch }
    const nextCategoryName = (updatedItem.category || '').trim()
    const oldCategoryName = (baseItem.category || '').trim()

    let nextCategories = snapshot.map((cat) => {
      const catName = (cat.name || '').trim()
      const catLower = catName.toLowerCase()
      const items = [...(cat.items ?? [])]
      const existingIdx = items.findIndex((i) => i.alias === alias)

      if (catLower === CAT_ALL) {
        if (existingIdx >= 0) items[existingIdx] = updatedItem
        return { ...cat, items }
      }

      if (catLower === CAT_FAVORITES) {
        const shouldBeFav = updatedItem.show && updatedItem.favorite
        if (shouldBeFav && existingIdx >= 0) items[existingIdx] = updatedItem
        else if (shouldBeFav && existingIdx === -1) items.push(updatedItem)
        else if (!shouldBeFav && existingIdx >= 0) items.splice(existingIdx, 1)
        return { ...cat, items }
      }

      if (catLower === CAT_HIDDEN) {
        const shouldBeHidden = !updatedItem.show
        if (shouldBeHidden && existingIdx >= 0) items[existingIdx] = updatedItem
        else if (shouldBeHidden && existingIdx === -1) items.push(updatedItem)
        else if (!shouldBeHidden && existingIdx >= 0) items.splice(existingIdx, 1)
        return { ...cat, items }
      }

      if (nextCategoryName && catName === nextCategoryName) {
        if (existingIdx >= 0) items[existingIdx] = updatedItem
        else items.push(updatedItem)
        return { ...cat, items }
      }

      if (oldCategoryName && catName === oldCategoryName && oldCategoryName !== nextCategoryName) {
        if (existingIdx >= 0) items.splice(existingIdx, 1)
        return { ...cat, items }
      }

      if (existingIdx >= 0) {
        items[existingIdx] = updatedItem
      }
      return { ...cat, items }
    })

    if (
      nextCategoryName &&
      !RESERVED_CATEGORIES.has(nextCategoryName.toLowerCase()) &&
      !nextCategories.some((c) => (c.name || '').trim() === nextCategoryName)
    ) {
      nextCategories = [...nextCategories, { name: nextCategoryName, items: [updatedItem] }]
    }

    rawCategories = nextCategories
    return () => {
      rawCategories = snapshot
    }
  }

  async function handleMoveToCategory(item: HomepageItem, nextCategory: string) {
    const trimmedIcon = item.icon?.trim()
    const rollback = applyOptimisticItemUpdate(item.alias, {
      category: nextCategory,
      show: true,
    })
    try {
      await api.homepage.setItem({
        which: item.alias,
        value: {
          name: item.name,
          category: nextCategory,
          description: item.description,
          ...(trimmedIcon ? { icon: trimmedIcon } : {}),
          url: item.url,
          show: true,
          favorite: item.favorite,
          widget_config: item.widget_config ?? undefined,
        } as HomepageItemConfig,
      })
      if (!item.show) {
        await api.homepage.setItemVisible({ which: [item.alias], value: true })
      }
      toast.success(i18n.t('home.actions.movedCategory', { category: nextCategory }))
    } catch (err) {
      rollback()
      toast.error(normalizeGoDoxyError(err).message)
    }
  }

  async function handleToggleVisible(item: HomepageItem) {
    const nextShow = !item.show
    const rollback = applyOptimisticItemUpdate(item.alias, { show: nextShow })
    try {
      await api.homepage.setItemVisible({ which: [item.alias], value: nextShow })
      toast.success(nextShow ? i18n.t('home.actions.unhidden') : i18n.t('home.actions.hidden'))
    } catch (err) {
      rollback()
      toast.error(normalizeGoDoxyError(err).message)
    }
  }

  async function handleToggleFavorite(item: HomepageItem) {
    const nextFav = !item.favorite
    const rollback = applyOptimisticItemUpdate(item.alias, { favorite: nextFav })
    if (nextFav && activeCategory !== CAT_FAVORITES) {
      favIndicatorDot = true
    }
    try {
      await api.homepage.setItemFavorite({ which: [item.alias], value: nextFav })
      toast.success(
        nextFav ? i18n.t('home.actions.favorited') : i18n.t('home.actions.unfavorited')
      )
    } catch (err) {
      rollback()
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

  const canReorder = $derived(
    sortMethodPref.value === 'custom' &&
      !query.trim() &&
      !shouldSegment &&
      activeCategory !== CAT_HIDDEN &&
      displayedItems.length > 1
  )

  $effect(() => {
    const active = activeCategory
    const listEl = tabsListEl
    if (!listEl || !active) return
    const tabEl = listEl.querySelector<HTMLElement>(
      `[data-category-tab="${CSS.escape(active)}"]`
    )
    tabEl?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  })

  async function reorderItems(sourceAlias: string, targetIndex: number) {
    const currentList = [...displayedItems]
    const fromIdx = currentList.findIndex((i) => i.alias === sourceAlias)
    if (fromIdx < 0) return
    const boundedTarget = Math.max(0, Math.min(currentList.length - 1, targetIndex))
    if (fromIdx === boundedTarget) return

    const [moved] = currentList.splice(fromIdx, 1)
    if (!moved) return
    currentList.splice(boundedTarget, 0, moved)

    const orderField =
      activeCategory === CAT_ALL
        ? 'all_sort_order'
        : activeCategory === CAT_FAVORITES
          ? 'fav_sort_order'
          : 'sort_order'

    const updates = currentList
      .map((item, idx) => ({ item, idx }))
      .filter(({ item, idx }) => item[orderField] !== idx)
      .map(({ item, idx }) => ({ alias: item.alias, idx }))

    const snapshot = structuredClone($state.snapshot(rawCategories))
    const reorderedMap = new SvelteMap(currentList.map((item, idx) => [item.alias, idx]))
    const activeLower = activeCategory.toLowerCase()

    rawCategories = rawCategories.map((cat) => {
      const catName = cat.name?.trim() ?? ''
      const matchesTarget =
        (activeCategory === CAT_ALL && catName.toLowerCase() === CAT_ALL) ||
        (activeCategory === CAT_FAVORITES && catName.toLowerCase() === CAT_FAVORITES) ||
        (activeLower !== CAT_ALL && activeLower !== CAT_FAVORITES && catName === activeCategory)
      if (!matchesTarget) return cat

      const existing = [...(cat.items ?? [])]
      const updated = existing.map((it) => {
        const nextIdx = reorderedMap.get(it.alias)
        return nextIdx === undefined ? it : { ...it, [orderField]: nextIdx }
      })
      updated.sort((a, b) => {
        const posA = reorderedMap.get(a.alias)
        const posB = reorderedMap.get(b.alias)
        if (posA !== undefined && posB !== undefined) return posA - posB
        if (posA !== undefined) return -1
        if (posB !== undefined) return 1
        return 0
      })
      return { ...cat, items: updated }
    })

    try {
      await Promise.all(
        updates.map(({ alias, idx }) => {
          if (activeCategory === CAT_ALL) {
            return api.homepage.setItemAllSortOrder({ which: alias, value: idx })
          }
          if (activeCategory === CAT_FAVORITES) {
            return api.homepage.setItemFavSortOrder({ which: alias, value: idx })
          }
          return api.homepage.setItemSortOrder({ which: alias, value: idx })
        })
      )
    } catch (err) {
      rawCategories = snapshot
      toast.error(normalizeGoDoxyError(err, i18n.t('home.actions.reorderFailed')).message)
    }
  }

  function handleMoveOrder(item: HomepageItem, delta: -1 | 1) {
    const idx = displayedItems.findIndex((i) => i.alias === item.alias)
    if (idx < 0) return
    void reorderItems(item.alias, idx + delta)
  }

  function setSearchEngine(engine: HomeSearchEngine) {
    searchEnginePref.value = engine
  }
</script>

<section class="relative flex min-h-0 flex-1 flex-col gap-3">
  <!-- Toolbar: Scrollable Category Tabs + Searchbox -->
  <div class="flex flex-wrap items-center gap-2">
    <div class="min-w-0 flex-1">
      <TabsPrimitive.Root
        value={activeCategory}
        onValueChange={(val) => {
          if (val) setCategory(val)
        }}
      >
        <TabsPrimitive.List
          bind:ref={tabsListEl}
          class="inline-flex max-w-full flex-nowrap items-center gap-1 overflow-x-auto rounded-lg border border-border bg-muted/70 p-1 text-muted-foreground"
        >
          {#each allCategoryEntries as tab (tab.id)}
            <TabsPrimitive.Trigger
              value={tab.id}
              data-category-tab={tab.id}
              class="relative inline-flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-xs"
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
              <SearchEngineIcon
                engine={searchEnginePref.value === 'google' ? 'google' : 'duckduckgo'}
                class="h-4 w-4"
              />
            </button>
          {/snippet}
          <DropdownMenuPrimitive.Item
            onSelect={() => setSearchEngine('duckduckgo')}
            class="flex items-center justify-between gap-2 rounded-sm px-2.5 py-1.5 text-xs outline-none cursor-pointer data-[highlighted]:bg-accent"
          >
            <span class="inline-flex items-center gap-2">
              <SearchEngineIcon engine="duckduckgo" class="h-3.5 w-3.5 shrink-0" />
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
              <SearchEngineIcon engine="google" class="h-3.5 w-3.5 shrink-0" />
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
        class={cn(
          'h-9 text-sm',
          showWebSearchFallback ? 'pl-9' : 'pl-8',
          query ? (showWebSearchFallback && displayedItems.length === 0 ? 'pr-20' : 'pr-8') : 'pr-11'
        )}
      />

      {#if query}
        <div class="absolute right-2 flex items-center gap-1">
          {#if showWebSearchFallback && displayedItems.length === 0}
            <kbd
              aria-hidden="true"
              class="pointer-events-none inline-flex items-center rounded border border-border/80 bg-muted/70 px-1.5 py-0.5 font-mono text-[10px] leading-none text-muted-foreground"
            >
              Enter
            </kbd>
          {/if}
          <button
            type="button"
            onclick={() => setQuery('')}
            aria-label={i18n.t('home.search.clear')}
            class="inline-flex h-5 w-5 items-center justify-center rounded-sm text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <X class="h-3.5 w-3.5" />
          </button>
        </div>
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
      {#if wsManager.status === 'offline'}
        <div
          class="flex min-h-48 flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-card/50 p-6 text-center"
        >
          <p class="text-sm text-muted-foreground">{i18n.t('home.empty.offline')}</p>
        </div>
      {:else}
        <div
          class="grid gap-2.5"
          style:grid-template-columns="repeat({columns}, minmax(0, 1fr))"
        >
          {#each [1, 2, 3, 4, 5, 6] as idx (idx)}
            <Skeleton class="h-24 w-full rounded-lg" />
          {/each}
        </div>
      {/if}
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
      <div class="space-y-5" aria-label={i18n.t('nav.apps')}>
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
                  cardIndex={entry.flatIndex}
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
            cardIndex={idx}
            themeAware={homeUiPref.value.iconThemeAware}
            showCategoryPill={activeCategory === CAT_ALL || activeCategory === CAT_FAVORITES}
            {canReorder}
            isFirst={idx === 0}
            isLast={idx === displayedItems.length - 1}
            isDragging={dragAlias === item.alias}
            isDropTarget={dropTargetAlias === item.alias && dragAlias !== item.alias}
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
            onMoveOrder={handleMoveOrder}
            onDragStart={(it, event) => {
              dragAlias = it.alias
              dropTargetAlias = null
              if (event.dataTransfer) {
                event.dataTransfer.effectAllowed = 'move'
                event.dataTransfer.setData('text/plain', it.alias)
              }
            }}
            onDragOver={(it, event) => {
              if (!dragAlias || dragAlias === it.alias) return
              event.preventDefault()
              if (event.dataTransfer) {
                event.dataTransfer.dropEffect = 'move'
              }
              dropTargetAlias = it.alias
            }}
            onDrop={(it, event) => {
              event.preventDefault()
              const from = dragAlias || event.dataTransfer?.getData('text/plain') || ''
              const toIdx = displayedItems.findIndex((candidate) => candidate.alias === it.alias)
              dragAlias = null
              dropTargetAlias = null
              if (from && toIdx >= 0 && from !== it.alias) {
                void reorderItems(from, toIdx)
              }
            }}
            onDragEnd={() => {
              dragAlias = null
              dropTargetAlias = null
            }}
          />
        {/each}
      </div>
    {/if}
  </div>

  <!-- Inline dismissible keyboard hints bar on >= lg -->
  {#if viewport.isLg && homeUiPref.value.showKeyboardHints}
    <div class="flex justify-center pt-1">
      <div
        class="inline-flex items-center gap-2.5 rounded-full border border-border/70 bg-card/85 px-3.5 py-1.5 text-[11px] text-muted-foreground shadow-xs"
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
    onOptimisticSave={applyOptimisticItemUpdate}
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

