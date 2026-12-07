<script lang="ts">
  import { EventListBuffer } from '@/lib/event-list-buffer'
  import { wsManager } from '@/lib/ws-manager.svelte'
  import EventsListView from './EventsListView.svelte'
  import { isHomeEvent, type HomeEvent } from './events'

  let events = $state<HomeEvent[]>([])
  let connectedOnce = $state(false)

  $effect(() => {
    const buffer = new EventListBuffer<HomeEvent>({
      maxSize: 100,
      flushIntervalMs: 150,
      onFlush: (next) => {
        events = [...next]
      },
    })

    const sub = wsManager.subscribe<unknown>({
      endpoint: '/events',
      deduplicate: false,
      onOpen: () => {
        connectedOnce = true
      },
      onMessage: (payload) => {
        connectedOnce = true
        if (isHomeEvent(payload)) {
          buffer.push(payload)
        }
      },
    })

    return () => {
      sub.unsubscribe()
      buffer.destroy()
    }
  })
</script>

<EventsListView {events} connected={connectedOnce} offline={wsManager.status === 'offline'} />
