<script lang="ts">
  import { Globe } from '@lucide/svelte'
  import { themeController } from '@/lib/theme.svelte'
  import { cn } from '@/lib/utils'

  interface Props {
    alias?: string
    url?: string
    name?: string
    size?: number
    themeAware?: boolean
    class?: string
  }

  let {
    alias,
    url,
    name = '',
    size = 32,
    themeAware = false,
    class: className = '',
  }: Props = $props()

  const src = $derived.by<string | null>(() => {
    const params = new URLSearchParams()
    if (url && url.trim()) {
      params.set('url', url.trim())
    } else if (alias && alias.trim()) {
      params.set('alias', alias.trim())
    } else {
      return null
    }

    if (themeAware) {
      params.set('variant', themeController.resolvedTheme === 'dark' ? 'light' : 'dark')
    }

    return `/api/v1/favicon?${params.toString()}`
  })

  let failedSrc = $state<string | null>(null)
  const showImage = $derived(Boolean(src) && failedSrc !== src)
</script>

<span
  class={cn(
    'inline-flex shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted/60',
    className
  )}
  style:width="{size}px"
  style:height="{size}px"
>
  {#if showImage && src}
    <img
      {src}
      alt={name || alias || ''}
      width={size}
      height={size}
      loading="eager"
      decoding="async"
      class="h-full w-full object-contain"
      onerror={() => {
        failedSrc = src
      }}
    />
  {:else}
    <Globe
      class="text-muted-foreground"
      style="width: {Math.round(size * 0.6)}px; height: {Math.round(size * 0.6)}px;"
    />
  {/if}
</span>

