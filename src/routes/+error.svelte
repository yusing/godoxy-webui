<script lang="ts">
  import { page } from '$app/state'
  import { ArrowLeft } from '@lucide/svelte'
  import { i18n } from '@/i18n/index.svelte'
</script>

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
    <!-- eslint-disable svelte/no-navigation-without-resolve -->
    <a
      href="/"
      class="inline-flex h-9 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground shadow-xs transition-colors hover:bg-primary/90"
    >
      <ArrowLeft class="h-4 w-4" />
      <span>{i18n.t('app.backToDashboard')}</span>
    </a>
    <!-- eslint-enable svelte/no-navigation-without-resolve -->
  </div>
</main>

