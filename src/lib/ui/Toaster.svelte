<script lang="ts">
  import { Toaster as SonnerToaster } from 'svelte-sonner'
  import { themeController } from '@/lib/theme.svelte'

  interface Props {
    /** Renders only toasts sent with this `toasterId`; omit for the app-wide toaster. */
    id?: string
    /** Show every toast instead of a collapsed stack. */
    expand?: boolean
  }

  let { id, expand = false }: Props = $props()
</script>

<SonnerToaster
  {id}
  {expand}
  theme={themeController.resolvedTheme}
  position="bottom-right"
  richColors
  closeButton
  toastOptions={{
    classes: {
      toast:
        'border border-border bg-card text-card-foreground shadow-lg font-sans text-sm',
      description: 'text-muted-foreground text-xs',
    },
  }}
/>
