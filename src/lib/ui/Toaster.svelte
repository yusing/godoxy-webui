<script lang="ts">
  import { Toaster as SonnerToaster } from 'svelte-sonner'
  import { themeController } from '@/lib/theme.svelte'
</script>

<SonnerToaster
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

