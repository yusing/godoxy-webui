<script lang="ts">
  import { goto } from '$app/navigation'
  import { page } from '$app/state'
  import { i18n } from '@/i18n/index.svelte'
  import { api, normalizeGoDoxyError } from '@/lib/api-client'
  import { resolveSafeRedirect } from '@/lib/components/shell/shortcuts'
  import { Button, Card, Input } from '@/lib/ui'

  let username = $state('')
  let password = $state('')
  let submitting = $state(false)
  let errorMessage = $state('')

  async function handleSubmit(event: SubmitEvent) {
    event.preventDefault()
    errorMessage = ''

    const trimmedUser = username.trim()
    if (!trimmedUser || !password) {
      errorMessage = i18n.t('auth.requiredFields')
      return
    }

    submitting = true
    try {
      await api.auth.callback(
        { username: trimmedUser, password },
        { format: 'text' }
      )
      const target = resolveSafeRedirect(page.url.searchParams.get('redirect'), '/')
      // eslint-disable-next-line svelte/no-navigation-without-resolve
      await goto(target, { replaceState: true })
    } catch (err) {
      const normalized = normalizeGoDoxyError(err, i18n.t('auth.invalidCredentials'))
      errorMessage = normalized.message
    } finally {
      submitting = false
    }
  }
</script>

<svelte:head>
  <title>{i18n.t('auth.loginTitle')} — {i18n.t('app.title')}</title>
</svelte:head>

<main class="flex min-h-dvh items-center justify-center bg-background p-4">
  <div class="w-full max-w-sm">
    <Card class="shadow-md" contentClass="p-6">
      <div class="mb-6 flex flex-col items-center gap-2 text-center">
        <img src="/icon0.svg" alt="" width="36" height="36" class="h-9 w-9" />
        <h1 class="text-xl font-semibold tracking-tight text-foreground">
          {i18n.t('auth.loginTitle')}
        </h1>
        <p class="text-xs text-muted-foreground">
          {i18n.t('auth.loginDescription')}
        </p>
      </div>

      <form class="space-y-4" onsubmit={handleSubmit} novalidate>
        <div class="space-y-1.5">
          <label for="login-username" class="block text-xs font-medium text-foreground">
            {i18n.t('auth.username')}
          </label>
          <Input
            id="login-username"
            name="username"
            type="text"
            autocomplete="username"
            required
            bind:value={username}
            disabled={submitting}
            aria-invalid={Boolean(errorMessage) && !username.trim()}
          />
        </div>

        <div class="space-y-1.5">
          <label for="login-password" class="block text-xs font-medium text-foreground">
            {i18n.t('auth.password')}
          </label>
          <Input
            id="login-password"
            name="password"
            type="password"
            autocomplete="current-password"
            required
            bind:value={password}
            disabled={submitting}
            aria-invalid={Boolean(errorMessage)}
            aria-describedby={errorMessage ? 'login-error' : undefined}
          />
          {#if errorMessage}
            <p id="login-error" role="alert" class="text-xs font-medium text-destructive">
              {errorMessage}
            </p>
          {/if}
        </div>

        <Button type="submit" class="w-full" disabled={submitting}>
          {submitting ? i18n.t('auth.signingIn') : i18n.t('auth.signIn')}
        </Button>
      </form>
    </Card>
  </div>
</main>

