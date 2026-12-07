<script lang="ts">
  import type { IconMetaSearch } from '@/lib/api'
  import { api, createAbortableRequest, isAbortError } from '@/lib/api-client'
  import IconSearchFieldView from './IconSearchFieldView.svelte'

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
  let searchQuery = $state('')

  const abortCtrl = createAbortableRequest()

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
</script>

<IconSearchFieldView
  bind:value
  {id}
  {themeAware}
  {defaultKeyword}
  {open}
  bind:searchQuery
  bind:results
  {searching}
  bind:searchError
  bind:hasSearched
  bind:showResults
/>
