<script lang="ts">
  import { beforeNavigate, goto } from '$app/navigation'
  import { i18n } from '@/i18n/index.svelte'
  import { Button, Dialog } from '@/lib/ui'

  interface Props {
    isDirty: boolean
    /** Prompt visibility; `requestAction` and blocked navigations open it. */
    open?: boolean
    onSave?: () => Promise<boolean> | boolean
    onDiscard?: () => void
  }

  let { isDirty, open = $bindable(false), onSave, onDiscard }: Props = $props()

  let saving = $state(false)
  let bypassNext = $state(false)
  let pendingAction = $state<(() => void | Promise<void>) | null>(null)

  export function requestAction(action: () => void | Promise<void>): void {
    if (!isDirty) {
      void action()
      return
    }
    pendingAction = action
    open = true
  }

  beforeNavigate(({ cancel, to }) => {
    if (!isDirty || bypassNext || !to) return
    cancel()
    const targetUrl = to.url
    pendingAction = async () => {
      bypassNext = true
      try {
        // eslint-disable-next-line svelte/no-navigation-without-resolve
        await goto(targetUrl)
      } finally {
        bypassNext = false
      }
    }
    open = true
  })

  function handleBeforeUnload(event: BeforeUnloadEvent) {
    event.preventDefault()
    event.returnValue = ''
  }

  $effect(() => {
    if (typeof window === 'undefined' || !isDirty) return
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload)
    }
  })

  async function handleSaveAndContinue() {
    if (!onSave) {
      await handleDiscard()
      return
    }
    saving = true
    try {
      const ok = await onSave()
      if (ok) {
        const next = pendingAction
        pendingAction = null
        open = false
        await next?.()
      }
    } finally {
      saving = false
    }
  }

  async function handleDiscard() {
    onDiscard?.()
    const next = pendingAction
    pendingAction = null
    open = false
    await next?.()
  }

  function handleCancel() {
    pendingAction = null
    open = false
  }
</script>

<Dialog
  bind:open
  title={i18n.t('dirtyGuard.title')}
  description={i18n.t('dirtyGuard.description')}
  onOpenChange={(next) => {
    if (!next) pendingAction = null
  }}
>
  <p class="text-sm text-muted-foreground">
    {i18n.t('dirtyGuard.message')}
  </p>

  {#snippet footer()}
    <Button variant="ghost" size="sm" onclick={handleCancel} disabled={saving}>
      {i18n.t('dirtyGuard.cancel')}
    </Button>
    <Button variant="destructive" size="sm" onclick={handleDiscard} disabled={saving}>
      {i18n.t('dirtyGuard.discard')}
    </Button>
    {#if onSave}
      <Button variant="default" size="sm" onclick={handleSaveAndContinue} disabled={saving}>
        {saving ? i18n.t('dirtyGuard.saving') : i18n.t('dirtyGuard.saveAndContinue')}
      </Button>
    {/if}
  {/snippet}
</Dialog>

