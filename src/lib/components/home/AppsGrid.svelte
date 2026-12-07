<script lang="ts">
  import { untrack } from 'svelte'
  import { replaceState } from '$app/navigation'
  import { page } from '$app/state'
  import type { HealthMap, HomepageCategory } from '@/lib/api'
  import { createPref } from '@/lib/persisted.svelte'
  import { wsManager } from '@/lib/ws-manager.svelte'
  import AppsGridView, { CAT_ALL } from './AppsGridView.svelte'

  const sortMethodPref = createPref('home.sortMethod')
  const homeUiPref = createPref('home.ui')
  const searchEnginePref = createPref('home.searchEngine')

  let rawCategories = $state<HomepageCategory[]>([])
  let healthMap = $state<HealthMap>({})
  let loaded = $state(false)

  let activeCategory = $state<string>(page.url.searchParams.get('cat') || CAT_ALL)
  let query = $state<string>(page.url.searchParams.get('q') || '')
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

  function handleCategoryChange(next: string) {
    if (urlSyncTimer) {
      clearTimeout(urlSyncTimer)
      urlSyncTimer = null
    }
    syncUrl(next, query)
  }

  function handleQueryChange(next: string) {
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
</script>

<AppsGridView
  bind:categories={rawCategories}
  {healthMap}
  {loaded}
  offline={wsManager.status === 'offline'}
  bind:activeCategory
  bind:query
  sortMethod={sortMethodPref.value}
  bind:homeUi={homeUiPref.value}
  bind:searchEngine={searchEnginePref.value}
  onCategoryChange={handleCategoryChange}
  onQueryChange={handleQueryChange}
/>
