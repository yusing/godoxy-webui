<script module lang="ts">
  export type ContainerAction = 'start' | 'stop' | 'restart'
</script>

<script lang="ts">
  import { Loader2, Play, RotateCw, Square } from '@lucide/svelte'
  import { i18n } from '@/i18n/index.svelte'
  import type { ContainerActionAvailability } from '@/lib/container-control'
  import { Button } from '@/lib/ui'

  interface Props {
    availability: ContainerActionAvailability
    /** Action awaiting a response; disables all buttons and spins its icon. */
    busyAction?: ContainerAction | null
    size?: 'xs' | 'sm'
    onAction?: (action: ContainerAction) => void
  }

  let { availability, busyAction = null, size = 'sm', onAction }: Props = $props()
</script>

<div class="flex flex-wrap items-center gap-1.5">
  <Button
    variant="outline"
    {size}
    disabled={busyAction !== null || !availability.canStart}
    onclick={() => onAction?.('start')}
  >
    {#if busyAction === 'start'}
      <Loader2 class="h-3.5 w-3.5 animate-spin" />
    {:else}
      <Play class="h-3.5 w-3.5 text-tone-running" />
    {/if}
    <span>{i18n.t('home.actions.start')}</span>
  </Button>

  <Button
    variant="outline"
    {size}
    disabled={busyAction !== null || !availability.canStop}
    onclick={() => onAction?.('stop')}
  >
    {#if busyAction === 'stop'}
      <Loader2 class="h-3.5 w-3.5 animate-spin" />
    {:else}
      <Square class="h-3.5 w-3.5 text-tone-stopped" />
    {/if}
    <span>{i18n.t('home.actions.stop')}</span>
  </Button>

  <Button
    variant="outline"
    {size}
    disabled={busyAction !== null || !availability.canRestart}
    onclick={() => onAction?.('restart')}
  >
    {#if busyAction === 'restart'}
      <Loader2 class="h-3.5 w-3.5 animate-spin" />
    {:else}
      <RotateCw class="h-3.5 w-3.5 text-tone-starting" />
    {/if}
    <span>{i18n.t('home.actions.restart')}</span>
  </Button>
</div>
