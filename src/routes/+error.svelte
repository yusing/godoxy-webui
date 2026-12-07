<script lang="ts">
  import { page } from '$app/state'
  import { ArrowLeft, RotateCcw } from '@lucide/svelte'
  import { i18n } from '@/i18n/index.svelte'
  import { Button } from '@/lib/ui'

  function handleRetry() {
    if (typeof window !== 'undefined') {
      window.location.reload()
    }
  }

  function handleGoBack() {
    if (typeof window !== 'undefined') {
      if (window.history.length > 1) {
        window.history.back()
      } else {
        window.location.assign('/')
      }
    }
  }
</script>

<svelte:head>
  <title>{page.status} · {i18n.t('app.title')}</title>
</svelte:head>

<main class="flex min-h-dvh flex-col items-center justify-center bg-background p-6 text-center">
  <div class="flex max-w-md flex-col items-center gap-4">
    <p class="font-mono text-5xl font-semibold tracking-tight text-primary tabular-nums">
      {page.status}
    </p>
    <div class="space-y-1">
      <h1 class="text-lg font-semibold text-foreground">
        {page.status === 404 ? i18n.t('error.notFoundTitle') : i18n.t('error.unexpectedTitle')}
      </h1>
      <p class="text-sm text-muted-foreground">
        {page.error?.message ||
          (page.status === 404
            ? i18n.t('error.notFoundDescription')
            : i18n.t('error.unexpectedDescription'))}
      </p>
    </div>
    <div class="flex flex-wrap items-center justify-center gap-2">
      <Button variant="default" size="sm" onclick={handleRetry}>
        <RotateCcw class="h-4 w-4" />
        <span>{i18n.t('error.tryAgain')}</span>
      </Button>
      <Button variant="outline" size="sm" onclick={handleGoBack}>
        <ArrowLeft class="h-4 w-4" />
        <span>{i18n.t('error.goBack')}</span>
      </Button>
      <!-- eslint-disable svelte/no-navigation-without-resolve -->
      <a
        href="/"
        class="inline-flex h-8 items-center justify-center gap-2 rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
      >
        <span>{i18n.t('app.backToDashboard')}</span>
      </a>
      <!-- eslint-enable svelte/no-navigation-without-resolve -->
    </div>
  </div>
</main>

