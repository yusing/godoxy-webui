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
  }

  let { value = $bindable(''), id = 'app-icon-input', themeAware = false }: Props = $props()

  let results = $state<IconMetaSearch[]>([])
  let searching = $state(false)
  let searchKeyword = $state(extractIconSearchKeyword(value))
  let showResults = $state(false)

  const abortCtrl = createAbortableRequest()

  $effect(() => {
    const kw = extractIconSearchKeyword(value)
    if (kw !== searchKeyword && !showResults) {
      searchKeyword = kw
    }
  })

  $effect(() => {
    const q = searchKeyword.trim()
    if (!q || q.startsWith('http://') || q.startsWith('https://') || q.startsWith('/')) {
      results = []
      searching = false
      abortCtrl.abort()
      return
    }

    const timer = setTimeout(() => {
      const signal = abortCtrl.nextSignal()
      searching = true
      api.icons
        .icons({ keyword: q, limit: 5 }, { signal })
        .then((res) => {
          results = Array.isArray(res.data) ? res.data : []
        })
        .catch((err) => {
          if (!isAbortError(err)) {
            results = []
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

  const trimmedValue = $derived(value.trim())
  const isInvalid = $derived(trimmedValue.length > 0 && !isValidIconUrl(trimmedValue))

  function handleInput(next: string) {
    value = next
    searchKeyword = extractIconSearchKeyword(next)
    showResults = true
  }

  function selectIconUrl(url: string) {
    value = url
    searchKeyword = extractIconSearchKeyword(url)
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
      value={value}
      oninput={(e) => handleInput(e.currentTarget.value)}
      onfocus={() => {
        showResults = true
      }}
      placeholder={i18n.t('home.edit.iconPlaceholder')}
      aria-invalid={isInvalid}
      class="pr-8 pl-8 font-mono text-xs"
    />
    <div class="absolute top-1/2 right-2 flex -translate-y-1/2 items-center gap-1">
      {#if searching}
        <Loader2 class="h-3.5 w-3.5 animate-spin text-muted-foreground" />
      {:else if trimmedValue}
        <button
          type="button"
          onclick={() => {
            value = ''
            searchKeyword = ''
            results = []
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

  {#if showResults && results.length > 0}
    <div class="rounded-md border border-border bg-popover p-1.5 shadow-sm">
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
    </div>
  {/if}
</div>

