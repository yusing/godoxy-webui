<script lang="ts">
  import { Check, Container, Copy, Plus, ShieldCheck, Terminal } from '@lucide/svelte'
  import { i18n } from '@/i18n/index.svelte'
  import type { AgentContainerRuntime } from '@/lib/api'
  import type { GoDoxyErrorInput } from '@/lib/components/shell/error-tree'
  import GoDoxyErrorAlert from '@/lib/components/shell/GoDoxyErrorAlert.svelte'
  import { Button, Checkbox, Dialog, Input, Select } from '@/lib/ui'

  interface Props {
    open?: boolean
    onOpenChange?: (open: boolean) => void
    agentType?: 'docker' | 'system'
    name?: string
    host?: string
    port?: string
    containerRuntime?: AgentContainerRuntime
    nightly?: boolean
    explicitOnly?: boolean
    addToConfig?: boolean
    /** Step 1 request in flight. */
    creating?: boolean
    /** Step 2 request in flight. */
    verifying?: boolean
    /** The generated configuration was just copied. */
    copied?: boolean
    error?: GoDoxyErrorInput | null
    /** Compose file or install command from step 1; enables step 2. */
    generated?: string | null
    /** Called when a field that affects the generated configuration changes. */
    onEdit?: () => void
    onCreate?: () => void
    onVerify?: () => void
    onCopy?: () => void
  }

  let {
    open = $bindable(false),
    onOpenChange,
    agentType = $bindable('docker'),
    name = $bindable(''),
    host = $bindable(''),
    port = $bindable('8890'),
    containerRuntime = $bindable('docker'),
    nightly = $bindable(false),
    explicitOnly = $bindable(false),
    addToConfig = $bindable(true),
    creating = false,
    verifying = false,
    copied = false,
    error = null,
    generated = null,
    onEdit,
    onCreate,
    onVerify,
    onCopy,
  }: Props = $props()

  const busy = $derived(creating || verifying)

  const agentTypeOptions = $derived([
    {
      value: 'docker',
      label: i18n.t('servers.addAgent.typeDocker'),
      description: i18n.t('servers.addAgent.typeDockerDesc'),
    },
    {
      value: 'system',
      label: i18n.t('servers.addAgent.typeSystem'),
      description: i18n.t('servers.addAgent.typeSystemDesc'),
    },
  ])

  const runtimeOptions = $derived([
    { value: 'docker', label: 'Docker' },
    { value: 'podman', label: 'Podman' },
  ])
</script>

<Dialog
  bind:open
  {onOpenChange}
  title={i18n.t('servers.addAgent.title')}
  description={i18n.t('servers.addAgent.description')}
  class="max-w-xl"
>
  <div class="space-y-4">
    {#if error}
      <GoDoxyErrorAlert {error} />
    {/if}

    <div class="space-y-2">
      <span class="text-xs font-medium text-foreground">{i18n.t('servers.addAgent.agentType')}</span>
      <div class="grid grid-cols-1 gap-2.5 sm:grid-cols-2" role="radiogroup" aria-label={i18n.t('servers.addAgent.agentType')}>
        {#each agentTypeOptions as opt (opt.value)}
          {@const selected = agentType === opt.value}
          <button
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={busy}
            onclick={() => {
              agentType = opt.value === 'system' ? 'system' : 'docker'
              onEdit?.()
            }}
            class="flex items-start gap-2.5 rounded-lg border px-3 py-2.5 text-left transition-colors cursor-pointer disabled:opacity-50 {selected
              ? 'border-primary/70 bg-primary/8 text-foreground'
              : 'border-border/60 bg-muted/25 text-muted-foreground hover:border-border hover:bg-muted/40'}"
          >
            <span
              class="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md {selected
                ? 'bg-primary/15 text-primary'
                : 'bg-muted/60 text-muted-foreground'}"
            >
              {#if opt.value === 'docker'}
                <Container class="h-4 w-4" />
              {:else}
                <Terminal class="h-4 w-4" />
              {/if}
            </span>
            <span class="min-w-0">
              <span class="block text-xs font-semibold text-foreground">{opt.label}</span>
              {#if opt.description}
                <span class="mt-0.5 block text-[11px] leading-snug text-muted-foreground">
                  {opt.description}
                </span>
              {/if}
            </span>
          </button>
        {/each}
      </div>
    </div>

    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <label class="space-y-1">
        <span class="text-xs font-medium text-foreground">{i18n.t('servers.addAgent.name')}</span>
        <Input
          bind:value={name}
          oninput={() => onEdit?.()}
          placeholder={i18n.t('servers.addAgent.namePlaceholder')}
          disabled={busy}
        />
      </label>

      <label class="space-y-1">
        <span class="text-xs font-medium text-foreground">{i18n.t('servers.addAgent.host')}</span>
        <Input
          bind:value={host}
          oninput={() => onEdit?.()}
          placeholder={i18n.t('servers.addAgent.hostPlaceholder')}
          disabled={busy}
        />
      </label>

      <label class="space-y-1">
        <span class="text-xs font-medium text-foreground">{i18n.t('servers.addAgent.port')}</span>
        <Input
          type="number"
          min={1}
          max={65535}
          bind:value={port}
          oninput={() => onEdit?.()}
          disabled={busy}
        />
      </label>

      <div class="space-y-1">
        <span class="text-xs font-medium text-foreground">
          {i18n.t('servers.addAgent.containerRuntime')}
        </span>
        <Select
          value={containerRuntime}
          onValueChange={(v) => {
            containerRuntime = v === 'podman' ? 'podman' : 'docker'
            onEdit?.()
          }}
          options={runtimeOptions}
          disabled={busy}
          ariaLabel={i18n.t('servers.addAgent.containerRuntime')}
        />
      </div>
    </div>

    <div class="flex flex-col gap-2.5 rounded-md border border-border bg-muted/30 p-3">
      {#if agentType === 'docker'}
        <label class="flex items-center gap-2 text-xs text-foreground cursor-pointer">
          <Checkbox
            bind:checked={nightly}
            onCheckedChange={() => onEdit?.()}
            disabled={busy}
          />
          <span>{i18n.t('servers.addAgent.nightly')}</span>
        </label>
      {/if}
      <label class="flex items-center gap-2 text-xs text-foreground cursor-pointer">
        <Checkbox
          bind:checked={explicitOnly}
          onCheckedChange={() => onEdit?.()}
          disabled={busy}
        />
        <span>{i18n.t('servers.addAgent.explicitOnly')}</span>
      </label>
      <label class="flex items-center gap-2 text-xs text-foreground cursor-pointer">
        <Checkbox bind:checked={addToConfig} disabled={busy} />
        <span>{i18n.t('servers.addAgent.addToConfig')}</span>
      </label>
    </div>

    {#if generated}
      <div class="space-y-1.5">
        <div class="flex items-center justify-between gap-2">
          <span class="text-xs font-medium text-foreground">
            {agentType === 'docker'
              ? i18n.t('servers.addAgent.composePreview')
              : i18n.t('servers.addAgent.installScriptPreview')}
          </span>
          <Button
            variant="outline"
            size="xs"
            onclick={() => onCopy?.()}
          >
            {#if copied}
              <Check class="h-3.5 w-3.5 text-success" />
              {i18n.t('servers.addAgent.copied')}
            {:else}
              <Copy class="h-3.5 w-3.5" />
              {i18n.t('servers.addAgent.copy')}
            {/if}
          </Button>
        </div>
        <pre
          class="max-h-44 overflow-auto rounded-md border border-border bg-muted/50 p-3 font-mono text-[11px] leading-relaxed text-foreground"
        >{generated}</pre>
      </div>
    {/if}
  </div>

  {#snippet footer()}
    <Button
      variant="outline"
      size="sm"
      onclick={() => {
        open = false
      }}
      disabled={busy}
    >
      {i18n.t('dirtyGuard.cancel')}
    </Button>
    <Button
      variant={generated ? 'secondary' : 'default'}
      size="sm"
      onclick={() => onCreate?.()}
      disabled={busy}
    >
      <Plus class="h-3.5 w-3.5" />
      {creating
        ? i18n.t('servers.addAgent.creating')
        : agentType === 'system'
          ? i18n.t('servers.addAgent.step1CreateInstall')
          : i18n.t('servers.addAgent.step1Create')}
    </Button>
    <Button
      variant="default"
      size="sm"
      onclick={() => onVerify?.()}
      disabled={!generated || busy}
    >
      <ShieldCheck class="h-3.5 w-3.5" />
      {verifying ? i18n.t('servers.addAgent.verifying') : i18n.t('servers.addAgent.step2Verify')}
    </Button>
  {/snippet}
</Dialog>
