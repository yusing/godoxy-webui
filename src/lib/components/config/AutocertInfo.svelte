<script lang="ts">
  import { onMount } from 'svelte'
  import { i18n } from '@/i18n/index.svelte'
  import type { CertInfo } from '@/lib/api'
  import { api, normalizeGoDoxyError } from '@/lib/api-client'
  import AutocertInfoView from './AutocertInfoView.svelte'
  import CertRenewDialog from './CertRenewDialog.svelte'

  let certs = $state<CertInfo[]>([])
  let loading = $state(true)
  let errorMessage = $state<string | null>(null)
  let expanded = $state<string[]>([])
  let renewOpen = $state(false)

  async function fetchCerts() {
    loading = true
    errorMessage = null
    try {
      const res = await api.cert.info()
      const list = Array.isArray(res.data) ? res.data : []
      certs = list
      expanded = list.length > 0 ? ['cert-0'] : []
    } catch (err) {
      const status =
        typeof err === 'object' && err !== null && 'status' in err
          ? (err as { status?: number }).status
          : undefined
      if (status === 404) {
        certs = []
        expanded = []
      } else {
        errorMessage = normalizeGoDoxyError(err, i18n.t('config.autocert.loadFailed')).message
      }
    } finally {
      loading = false
    }
  }

  onMount(() => {
    void fetchCerts()
  })
</script>

<AutocertInfoView
  {certs}
  {loading}
  {errorMessage}
  bind:expanded
  onRenew={() => {
    renewOpen = true
  }}
/>

<CertRenewDialog
  bind:open={renewOpen}
  onCompleted={() => {
    void fetchCerts()
  }}
/>
