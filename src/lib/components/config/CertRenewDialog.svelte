<script lang="ts">
  import { wsManager, type WSSubscription } from '@/lib/ws-manager.svelte'
  import CertRenewDialogView, { type CertRenewStatus } from './CertRenewDialogView.svelte'

  interface Props {
    open?: boolean
    onCompleted?: () => void
  }

  let { open = $bindable(false), onCompleted }: Props = $props()

  let lines = $state<string[]>([])
  let status = $state<CertRenewStatus>('idle')
  let runSeq = $state(0)

  function restartRenewal() {
    runSeq += 1
  }

  // Connect to WS /cert/renew ONLY while dialog is open
  $effect(() => {
    if (!open) {
      status = 'idle'
      return
    }
    void runSeq
    lines = []
    status = 'running'

    const sub: WSSubscription = wsManager.subscribe<string>({
      endpoint: '/cert/renew',
      format: 'text',
      deduplicate: false,
      onMessage(chunk) {
        if (typeof chunk === 'string' && chunk.length > 0) {
          lines = [...lines, chunk]
        }
      },
      onError() {
        status = 'error'
      },
      onClose(ev) {
        if (status === 'running') {
          status = ev.wasClean || ev.code === 1000 ? 'done' : 'error'
          onCompleted?.()
        }
      },
    })

    return () => {
      sub.unsubscribe()
    }
  })
</script>

<CertRenewDialogView bind:open {status} {lines} onRetry={restartRenewal} />
