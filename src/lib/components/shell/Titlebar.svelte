<script lang="ts">
  import { onMount } from 'svelte'
  import { loadVersion } from '@/lib/version'
  import { wsManager } from '@/lib/ws-manager.svelte'
  import TitlebarView from './TitlebarView.svelte'

  interface Props {
    onOpenCommandPalette: () => void
  }

  let { onOpenCommandPalette }: Props = $props()

  let version = $state<string>('')

  onMount(() => {
    let cancelled = false
    // The version badge is optional; it stays hidden while signed out or offline.
    void loadVersion().then((value) => {
      if (!cancelled) version = value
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
