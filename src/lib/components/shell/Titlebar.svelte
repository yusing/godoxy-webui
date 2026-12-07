<script lang="ts">
  import { onMount } from 'svelte'
  import { api } from '@/lib/api-client'
  import { wsManager } from '@/lib/ws-manager.svelte'
  import TitlebarView from './TitlebarView.svelte'

  interface Props {
    onOpenCommandPalette: () => void
  }

  let { onOpenCommandPalette }: Props = $props()

  let version = $state<string>('')

  onMount(() => {
    let cancelled = false
    void api.version
      .version({ format: 'text' })
      .then((res) => {
        if (!cancelled && typeof res.data === 'string') {
          version = res.data.trim().replace(/^"|"$/g, '')
        }
      })
      .catch(() => {
        // version badge is optional when unauthenticated or offline
      })
    return () => {
      cancelled = true
    }
  })
</script>

<TitlebarView
  wsStatus={wsManager.status}
  {version}
  {onOpenCommandPalette}
  onReconnect={() => wsManager.reconnectAll()}
/>
