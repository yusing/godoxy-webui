<script lang="ts">
  import { FilePlus2 } from '@lucide/svelte'
  import { mergeProps } from 'bits-ui'
  import { i18n } from '@/i18n/index.svelte'
  import { Button, Input, Popover, RadioGroup, Tooltip, type RadioOption } from '@/lib/ui'
  import type { FileListMap } from './ConfigSidebar.svelte'
  import { validateNewConfigFilename } from './config-helpers'

  interface Props {
    files: FileListMap
    onCreateFile: (type: 'provider' | 'middleware', filename: string) => void
    /** Popover visibility; bind to control it from outside. */
    open?: boolean
    newFileType?: 'provider' | 'middleware'
    /** Draft file name without the `.yml` suffix. */
    newFileName?: string
  }

  let {
    files,
    onCreateFile,
    open = $bindable(false),
    newFileType = $bindable('provider'),
    newFileName = $bindable(''),
  }: Props = $props()

  const newFileTypeOptions = $derived<RadioOption[]>([
    { value: 'provider', label: i18n.t('config.fileTypes.provider') },
    { value: 'middleware', label: i18n.t('config.fileTypes.middleware') },
  ])

  const newFileValidation = $derived(
    validateNewConfigFilename(newFileName, files[newFileType] ?? [])
  )

  const newFileErrorText = $derived.by(() => {
    if (!newFileName.trim()) return ''
    if (newFileValidation === 'invalid') return i18n.t('config.addFile.invalidName')
    if (newFileValidation === 'duplicate') return i18n.t('config.addFile.duplicateName')
    return ''
  })

  function handleCreateSubmit(event: SubmitEvent) {
    event.preventDefault()
    if (newFileValidation !== null) return
    const target = `${newFileName.trim()}.yml`
    const targetType = newFileType
    open = false
    newFileName = ''
    onCreateFile(targetType, target)
  }
</script>

<Popover bind:open align="end">
  {#snippet trigger({ props })}
    <Tooltip text={i18n.t('config.addFile.trigger')}>
      {#snippet children({ props: tipProps })}
        <!-- Merge so both triggers keep their handlers; a plain spread lets the
             tooltip's onclick replace the popover's and the popover never opens. -->
        <Button
          {...mergeProps(tipProps, props)}
          variant="outline"
          size="icon-sm"
          aria-label={i18n.t('config.addFile.trigger')}
        >
          <FilePlus2 class="h-3.5 w-3.5" />
        </Button>
      {/snippet}
    </Tooltip>
  {/snippet}
  <form onsubmit={handleCreateSubmit} class="space-y-3">
    <div class="text-xs font-semibold text-foreground">{i18n.t('config.addFile.title')}</div>
    <RadioGroup
      value={newFileType}
      options={newFileTypeOptions}
      orientation="horizontal"
      onValueChange={(v) => {
        if (v === 'provider' || v === 'middleware') newFileType = v
      }}
    />
    <div class="space-y-1">
      <div class="flex items-center gap-1">
        <Input
          bind:value={newFileName}
          placeholder={i18n.t('config.addFile.placeholder')}
          aria-label={i18n.t('config.addFile.placeholder')}
          class="h-8 font-mono text-xs"
        />
        <span class="shrink-0 font-mono text-xs text-muted-foreground">.yml</span>
      </div>
      {#if newFileErrorText}
        <p class="text-[11px] text-destructive">{newFileErrorText}</p>
      {/if}
    </div>
    <div class="flex justify-end gap-1.5">
      <Button
        type="button"
        variant="ghost"
        size="xs"
        onclick={() => {
          open = false
        }}
      >
        {i18n.t('dirtyGuard.cancel')}
      </Button>
      <Button type="submit" size="xs" disabled={newFileValidation !== null}>
        {i18n.t('config.addFile.create')}
      </Button>
    </div>
  </form>
</Popover>
