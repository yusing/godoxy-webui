<script lang="ts">
  import { KeyRound, RefreshCw, ShieldCheck, ShieldOff } from '@lucide/svelte'
  import { onMount } from 'svelte'
  import { i18n } from '@/i18n/index.svelte'
  import type { CertInfo } from '@/lib/api'
  import { api, normalizeGoDoxyError } from '@/lib/api-client'
  import { Accordion, Badge, Button, Skeleton, type AccordionItemData } from '@/lib/ui'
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

  function formatEpoch(sec: number): string {
    if (!Number.isFinite(sec) || sec <= 0) return '—'
    const ms = sec > 1e12 ? sec : sec * 1000
    return new Date(ms).toLocaleString()
  }

  function daysRemaining(sec: number): number | null {
    if (!Number.isFinite(sec) || sec <= 0) return null
    const ms = sec > 1e12 ? sec : sec * 1000
    return Math.floor((ms - Date.now()) / (1000 * 60 * 60 * 24))
  }

  const accordionItems = $derived<AccordionItemData[]>(
    certs.map((cert, idx) => ({
      value: `cert-${idx}`,
      title: cert.subject || cert.dns_names?.[0] || `Certificate #${idx + 1}`,
    }))
  )
</script>

<div class="overflow-hidden rounded-lg border border-border bg-card">
  <div class="flex flex-wrap items-center justify-between gap-2 border-b border-border/50 px-3.5 py-2.5">
    <div class="flex items-center gap-2">
      {#if certs.length > 0}
        <ShieldCheck class="h-4 w-4 text-tone-running" />
      {:else}
        <ShieldOff class="h-4 w-4 text-muted-foreground" />
      {/if}
      <span class="text-xs font-semibold text-foreground">
        {i18n.t('config.autocert.activeCertificates')}
      </span>
      {#if !loading && certs.length > 0}
        <Badge variant="secondary">{certs.length}</Badge>
      {/if}
    </div>
    <div class="flex items-center gap-1.5">
      <Button
        variant="ghost"
        size="xs"
        disabled={loading}
        onclick={() => void fetchCerts()}
        aria-label={i18n.t('config.reload')}
      >
        <RefreshCw class="h-3.5 w-3.5" />
      </Button>
      <Button
        variant="outline"
        size="xs"
        onclick={() => {
          renewOpen = true
        }}
      >
        <KeyRound class="h-3 w-3" />
        <span>{i18n.t('config.autocert.renewButton')}</span>
      </Button>
    </div>
  </div>

  {#if loading}
    <div class="space-y-2 p-3.5">
      <Skeleton class="h-9 w-full" />
      <Skeleton class="h-16 w-full" />
    </div>
  {:else if errorMessage}
    <p class="p-3.5 text-xs text-destructive">{errorMessage}</p>
  {:else if certs.length === 0}
    <p class="p-3.5 text-xs text-muted-foreground">{i18n.t('config.autocert.noCertificates')}</p>
  {:else}
    <Accordion
      type="multiple"
      bind:value={expanded}
      items={accordionItems}
      class="rounded-none border-0 bg-transparent divide-border/50"
    >
      {#snippet itemContent(item)}
        {@const idx = Number(item.value.replace('cert-', ''))}
        {@const cert = certs[idx]}
        {#if cert}
          {@const days = daysRemaining(cert.not_after)}
          <div class="space-y-2 pt-1 text-xs">
            <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div>
                <div class="text-[11px] text-muted-foreground">{i18n.t('config.autocert.issuer')}</div>
                <div class="font-mono text-foreground">{cert.issuer || '—'}</div>
              </div>
              <div>
                <div class="text-[11px] text-muted-foreground">{i18n.t('config.autocert.validFrom')}</div>
                <div class="font-mono text-foreground">{formatEpoch(cert.not_before)}</div>
              </div>
              <div>
                <div class="text-[11px] text-muted-foreground">{i18n.t('config.autocert.expiresAt')}</div>
                <div class="flex items-center gap-2 font-mono text-foreground">
                  <span>{formatEpoch(cert.not_after)}</span>
                  {#if days !== null}
                    <Badge variant={days <= 14 ? 'destructive' : days <= 30 ? 'warning' : 'success'}>
                      {i18n.t('config.autocert.daysLeft', { days })}
                    </Badge>
                  {/if}
                </div>
              </div>
              {#if cert.email_addresses?.length}
                <div>
                  <div class="text-[11px] text-muted-foreground">{i18n.t('config.autocert.emails')}</div>
                  <div class="font-mono text-foreground">{cert.email_addresses.join(', ')}</div>
                </div>
              {/if}
            </div>
            {#if cert.dns_names?.length}
              <div>
                <div class="mb-1 text-[11px] text-muted-foreground">
                  {i18n.t('config.autocert.dnsNames')}
                </div>
                <div class="flex flex-wrap gap-1">
                  {#each cert.dns_names as dns (dns)}
                    <span class="rounded bg-muted/60 px-2 py-0.5 font-mono text-[11px] text-foreground">{dns}</span>
                  {/each}
                </div>
              </div>
            {/if}
          </div>
        {/if}
      {/snippet}
    </Accordion>
  {/if}
</div>

<CertRenewDialog
  bind:open={renewOpen}
  onCompleted={() => {
    void fetchCerts()
  }}
/>
