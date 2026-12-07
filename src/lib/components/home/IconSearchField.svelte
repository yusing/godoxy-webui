<script lang="ts">
  import { Check, Loader2, Search, X } from '@lucide/svelte'
  import { i18n } from '@/i18n/index.svelte'
  import type { IconMetaSearch } from '@/lib/api'
  import { api, createAbortableRequest, isAbortError } from '@/lib/api-client'
  import AppIcon from '@/lib/components/common/AppIcon.svelte'
  import { buildCatalogIconUrl, extractIconSearchKeyword, isValidIconUrl } from '@/lib/match'
  import { Input } from '@/lib/ui'
  import { cn } from '@/lib/utils'

  interface Props {
    value?: string
    id?: string
    themeAware?: boolean
    defaultKeyword?: string
    open?: boolean
  }

  let {
    value = $bindable(''),
    id = 'app-icon-input',
    themeAware = false,
    defaultKeyword = '',
    open = true,
  }: Props = $props()

  let results = $state<IconMetaSearch[]>([])
  let searching = $state(false)
  let searchError = $state(false)
  let hasSearched = $state(false)
  let showResults = $state(false)
  let inputText = $state('')
  let searchQuery = $state('')
  let lastSyncedValue = ''
  let lastOpen: boolean | undefined

  const abortCtrl = createAbortableRequest()

  function looksLikeIconUri(raw: string): boolean {
    return (
      raw.startsWith('http://') ||
      raw.startsWith('https://') ||
      raw.startsWith('/') ||
      raw.startsWith('@')
    )
  }

  $effect(() => {
    if (!open && lastOpen) {
      showResults = false
      results = []
      searchError = false
      hasSearched = false
    }
    if (open && !lastOpen) {
      inputText = value
      lastSyncedValue = value
      const fallbackKw = extractIconSearchKeyword(defaultKeyword)
      searchQuery = value.trim() ? extractIconSearchKeyword(value) : fallbackKw
      showResults = false
    }
    lastOpen = open
  })

  $effect(() => {
    if (lastSyncedValue === '' && inputText === '' && value) {
      lastSyncedValue = value
      inputText = value
      searchQuery = extractIconSearchKeyword(value)
    } else if (value !== lastSyncedValue) {
      lastSyncedValue = value
      inputText = value
      const fallbackKw = extractIconSearchKeyword(defaultKeyword)
      searchQuery = value.trim() ? extractIconSearchKeyword(value) : fallbackKw
    }
  })

  $effect(() => {
    const q = searchQuery.trim()
    if (!q || q.startsWith('http://') || q.startsWith('https://') || q.startsWith('/')) {
      results = []
      searching = false
      searchError = false
      hasSearched = false
      abortCtrl.abort()
      return
    }

    const timer = setTimeout(() => {
      const signal = abortCtrl.nextSignal()
      searching = true
      searchError = false
      api.icons
        .icons({ keyword: q, limit: 5 }, { signal })
        .then((res) => {
          results = Array.isArray(res.data) ? res.data : []
          hasSearched = true
        })
        .catch((err) => {
          if (!isAbortError(err)) {
            results = []
            searchError = true
            hasSearched = true
          }
        })
        .finally(() => {
          searching = false
        })
    }, 250)

    return () => {
      clearTimeout(timer)
    }
  })

  $effect(() => {
    return () => {
      abortCtrl.abort()
    }
  })

  const trimmedInput = $derived(inputText.trim())
  const isInvalid = $derived(
    trimmedInput.length > 0 && looksLikeIconUri(trimmedInput) && !isValidIconUrl(trimmedInput)
  )

  function handleInput(next: string) {
    inputText = next
    const trimmed = next.trim()
    showResults = true

    if (!trimmed) {
      lastSyncedValue = ''
      value = ''
      searchQuery = extractIconSearchKeyword(defaultKeyword)
      return
    }

    if (isValidIconUrl(trimmed)) {
      lastSyncedValue = trimmed
      value = trimmed
      searchQuery = extractIconSearchKeyword(trimmed)
      return
    }

    if (looksLikeIconUri(trimmed)) {
      lastSyncedValue = next
      value = next
      searchQuery = trimmed.startsWith('@') ? extractIconSearchKeyword(trimmed) : ''
      return
    }

    // Catalog search keyword: search without overwriting the committed icon URL
    searchQuery = trimmed
  }

  function selectIconUrl(url: string) {
    lastSyncedValue = url
    value = url
    inputText = url
    searchQuery = extractIconSearchKeyword(url)
    showResults = false
  }
</script>

<div class="space-y-1.5">
  <div class="relative">
    <Search
      class="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
    />
    <Input
      {id}
      value={inputText}
      oninput={(e) => handleInput(e.currentTarget.value)}
      onfocus={() => {
        if (!searchQuery.trim() && defaultKeyword.trim()) {
          searchQuery = extractIconSearchKeyword(defaultKeyword)
        }
        showResults = true
      }}
      placeholder={i18n.t('home.edit.iconPlaceholder')}
      aria-invalid={isInvalid}
      class="pr-8 pl-8 font-mono text-xs"
    />
    <div class="absolute top-1/2 right-2 flex -translate-y-1/2 items-center gap-1">
      {#if searching}
        <Loader2 class="h-3.5 w-3.5 animate-spin text-muted-foreground" />
      {:else if trimmedInput || value.trim()}
        <button
          type="button"
          onclick={() => {
            inputText = ''
            lastSyncedValue = ''
            value = ''
            searchQuery = extractIconSearchKeyword(defaultKeyword)
            results = []
            searchError = false
            hasSearched = false
          }}
          aria-label={i18n.t('home.edit.clearIcon')}
          class="rounded-sm p-0.5 text-muted-foreground hover:text-foreground cursor-pointer"
        >
          <X class="h-3.5 w-3.5" />
        </button>
      {/if}
    </div>
  </div>

  {#if isInvalid}
    <p class="text-[11px] text-destructive">{i18n.t('home.edit.invalidIconUrl')}</p>
  {/if}

  {#if showResults && (results.length > 0 || searchError || (hasSearched && !searching && searchQuery.trim().length > 0))}
    <div class="rounded-md border border-border bg-popover p-1.5 shadow-sm">
      {#if results.length > 0}
        <div class="mb-1 px-1 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
          {i18n.t('home.edit.catalogResults')}
        </div>
        <div class="space-y-1">
          {#each results as icon (`${icon.Source}:${icon.Ref}`)}
            {@const baseUrl = buildCatalogIconUrl(icon)}
            {@const lightUrl = icon.Light ? buildCatalogIconUrl(icon, 'light') : null}
            {@const darkUrl = icon.Dark ? buildCatalogIconUrl(icon, 'dark') : null}
            <div
              class="flex flex-wrap items-center justify-between gap-2 rounded-sm px-1.5 py-1 hover:bg-accent/60"
            >
              <button
                type="button"
                onclick={() => selectIconUrl(baseUrl)}
                class="flex min-w-0 flex-1 items-center gap-2 text-left cursor-pointer"
              >
                <AppIcon url={baseUrl} name={icon.Ref} size={22} {themeAware} />
                <div class="min-w-0 flex-1">
                  <div class="truncate text-xs font-medium text-foreground">{icon.Ref}</div>
                  <div class="truncate font-mono text-[10px] text-muted-foreground">{baseUrl}</div>
                </div>
                {#if value === baseUrl}
                  <Check class="h-3.5 w-3.5 shrink-0 text-primary" />
                {/if}
              </button>

              {#if lightUrl || darkUrl}
                <div class="flex items-center gap-1">
                  {#if lightUrl}
                    <button
                      type="button"
                      onclick={() => selectIconUrl(lightUrl)}
                      title={lightUrl}
                      class={cn(
                        'inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] transition-colors cursor-pointer',
                        value === lightUrl
                          ? 'border-primary bg-primary/10 text-primary'
                          : 'border-border bg-background text-muted-foreground hover:text-foreground'
                      )}
                    >
                      <AppIcon url={lightUrl} name={icon.Ref} size={14} />
                      <span>{i18n.t('theme.light')}</span>
                    </button>
                  {/if}
                  {#if darkUrl}
                    <button
                      type="button"
                      onclick={() => selectIconUrl(darkUrl)}
                      title={darkUrl}
                      class={cn(
                        'inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] transition-colors cursor-pointer',
                        value === darkUrl
                          ? 'border-primary bg-primary/10 text-primary'
                          : 'border-border bg-background text-muted-foreground hover:text-foreground'
                      )}
                    >
                      <AppIcon url={darkUrl} name={icon.Ref} size={14} />
                      <span>{i18n.t('theme.dark')}</span>
                    </button>
                  {/if}
                </div>
              {/if}
            </div>
          {/each}
        </div>
      {:else if searchError}
        <p class="px-2 py-1.5 text-xs text-destructive">{i18n.t('home.edit.iconSearchError')}</p>
      {:else}
        <p class="px-2 py-1.5 text-xs text-muted-foreground">{i18n.t('home.edit.iconEmpty')}</p>
      {/if}
    </div>
  {/if}
</div>
