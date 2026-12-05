<script lang="ts">
  import '../styles/app.css'
  import { goto } from '$app/navigation'
  import { onMount, type Snippet } from 'svelte'
  import { installBfcacheReload } from '@/lib/bfcache-reload'
  import { languageController } from '@/lib/language.svelte'
  import { themeController } from '@/lib/theme.svelte'
  import { Toaster, TooltipPrimitive } from '@/lib/ui'

  let { children }: { children: Snippet } = $props()

  $effect(() => {
    // Keep DOM synced whenever theme preference or system theme changes
    void themeController.resolvedTheme
    themeController.syncDom()
  })

  $effect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = languageController.locale
    }
  })

  onMount(() => {
    const uninstallBfcache = installBfcacheReload()

    // One-time legacy hash redirect: /routes#<alias> -> /routes/<alias>, /servers#<agent> -> /servers/<agent>
    const pathname = window.location.pathname
    const rawHash = window.location.hash.replace(/^#/, '').trim()
    if (rawHash) {
      let decoded = rawHash
      try {
        decoded = decodeURIComponent(rawHash)
      } catch {
        decoded = rawHash
      }
      if (pathname === '/routes' || pathname === '/routes/') {
        // eslint-disable-next-line svelte/no-navigation-without-resolve
        void goto(`/routes/${encodeURIComponent(decoded)}`, { replaceState: true })
      } else if (pathname === '/servers' || pathname === '/servers/') {
        // eslint-disable-next-line svelte/no-navigation-without-resolve
        void goto(`/servers/${encodeURIComponent(decoded)}`, { replaceState: true })
      }
    }

    return () => {
      uninstallBfcache()
    }
  })
</script>

<TooltipPrimitive.Provider delayDuration={200}>
  {@render children()}
  <Toaster />
</TooltipPrimitive.Provider>

