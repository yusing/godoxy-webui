<script lang="ts">
  import type { Snippet } from 'svelte'
  import type { SupportedLocale } from '@/i18n/index.svelte'
  import { languageController } from '@/lib/language.svelte'
  import { themeController } from '@/lib/theme.svelte'
  import { Toaster, TooltipPrimitive } from '@/lib/ui'

  interface Props {
    theme?: 'light' | 'dark'
    locale?: SupportedLocale
    layout?: 'padded' | 'centered' | 'fullscreen'
    children: Snippet
  }

  let { theme = 'dark', locale = 'en', layout = 'padded', children }: Props = $props()

  $effect(() => {
    themeController.setTheme(theme)
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', theme === 'dark')
      document.documentElement.style.colorScheme = theme
      document.body.classList.toggle('dark', theme === 'dark')
    }
  })

  $effect(() => {
    languageController.setLanguage(locale)
  })
</script>

<TooltipPrimitive.Provider delayDuration={150}>
  <div
    class="bg-background text-foreground font-sans antialiased {layout === 'fullscreen'
      ? 'min-h-screen w-full'
      : layout === 'centered'
        ? 'flex min-h-[240px] w-full items-center justify-center p-6'
        : 'min-h-[120px] w-full p-6'}"
  >
    {@render children()}
  </div>
  <Toaster />
</TooltipPrimitive.Provider>
