<script lang="ts">
  import { Check, Container, Copy, Plus, ShieldCheck, Terminal } from '@lucide/svelte'
  import { i18n } from '@/i18n/index.svelte'
  import type { Agent, AgentContainerRuntime, PEMPairResponse } from '@/lib/api'
  import { api, normalizeGoDoxyError } from '@/lib/api-client'
  import type { GoDoxyErrorInput } from '@/lib/components/shell/error-tree'
  import GoDoxyErrorAlert from '@/lib/components/shell/GoDoxyErrorAlert.svelte'
  import { Button, Checkbox, Dialog, Input, Select, toast } from '@/lib/ui'

  interface Props {
    open?: boolean
    onAgentAdded?: (agents: Agent[]) => void
  }

  let { open = $bindable(false), onAgentAdded }: Props = $props()

  let agentType = $state<'docker' | 'system'>('docker')
  let name = $state('')
  let host = $state('')
  let port = $state('8890')
  let containerRuntime = $state<AgentContainerRuntime>('docker')
  let nightly = $state(false)
  let explicitOnly = $state(false)
  let addToConfig = $state(true)

  let creating = $state(false)
  let verifying = $state(false)
  let copied = $state(false)
  let error = $state<GoDoxyErrorInput | null>(null)

  let createdResult = $state<{
    compose: string
    ca: PEMPairResponse
    client: PEMPairResponse
    verifyHost: string
    runtime: AgentContainerRuntime
  } | null>(null)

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

  function resetForm() {
    agentType = 'docker'
    name = ''
    host = ''
    port = '8890'
    containerRuntime = 'docker'
    nightly = false
    explicitOnly = false
    addToConfig = true
    creating = false
    verifying = false
    copied = false
    error = null
    createdResult = null
  }

  function formatVerifyHost(rawHost: string, numericPort: number): string {
    const trimmed = rawHost.trim()
    if (trimmed.includes(':') && !trimmed.startsWith('[')) {
      // IPv6 literal without brackets
      return `[${trimmed}]:${numericPort}`
    }
    return `${trimmed}:${numericPort}`
  }

  async function copyCompose(text: string): Promise<boolean> {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text)
        copied = true
        setTimeout(() => {
          copied = false
        }, 2000)
        return true
      }
    } catch {
      // ignore clipboard failures
    }
    return false
  }

  async function handleCreate() {
    error = null
    const trimmedName = name.trim()
    const trimmedHost = host.trim()
    const numericPort = Number(port)

    if (!trimmedName || !trimmedHost) {
      error = i18n.t('servers.addAgent.requiredFields')
      return
    }
    if (!Number.isInteger(numericPort) || numericPort < 1 || numericPort > 65535) {
      error = i18n.t('servers.addAgent.invalidPort')
      return
    }

    const finalName =
      explicitOnly && !trimmedName.endsWith('!') ? `${trimmedName}!` : trimmedName

    creating = true
    try {
      const res = await api.agent.create({
        type: agentType,
        name: finalName,
        host: trimmedHost,
        port: numericPort,
        container_runtime: containerRuntime,
        nightly: agentType === 'docker' ? nightly : false,
      })
      const data = res.data
      createdResult = {
        compose: data.compose,
        ca: data.ca,
        client: data.client,
        verifyHost: formatVerifyHost(trimmedHost, numericPort),
        runtime: containerRuntime,
      }
      const didCopy = await copyCompose(data.compose)
      toast.success(
        didCopy
          ? i18n.t('servers.addAgent.composeCopied')
          : i18n.t('servers.addAgent.composeCreated')
      )
    } catch (err) {
      error = { ...normalizeGoDoxyError(err, i18n.t('servers.addAgent.createFailed')) }
    } finally {
      creating = false
    }
  }

  async function handleVerify() {
    if (!createdResult) return
    error = null
    verifying = true
    try {
      const res = await api.agent.verify({
        host: createdResult.verifyHost,
        ca: createdResult.ca,
        client: createdResult.client,
        container_runtime: createdResult.runtime,
        add_to_config: addToConfig,
      })
      const agents = Array.isArray(res.data?.agents) ? res.data.agents : []
      onAgentAdded?.(agents)
      toast.success(res.data?.message || i18n.t('servers.addAgent.verifySuccess'))
      open = false
      resetForm()
    } catch (err) {
      error = { ...normalizeGoDoxyError(err, i18n.t('servers.addAgent.verifyFailed')) }
    } finally {
      verifying = false
    }
  }
</script>

<Dialog
  bind:open
  onOpenChange={(next) => {
    if (!next) {
      resetForm()
    }
  }}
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
            disabled={creating || verifying}
            onclick={() => {
              agentType = opt.value === 'system' ? 'system' : 'docker'
              createdResult = null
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
          oninput={() => {
            createdResult = null
          }}
          placeholder={i18n.t('servers.addAgent.namePlaceholder')}
          disabled={creating || verifying}
        />
      </label>

      <label class="space-y-1">
        <span class="text-xs font-medium text-foreground">{i18n.t('servers.addAgent.host')}</span>
        <Input
          bind:value={host}
          oninput={() => {
            createdResult = null
          }}
          placeholder={i18n.t('servers.addAgent.hostPlaceholder')}
          disabled={creating || verifying}
        />
      </label>

      <label class="space-y-1">
        <span class="text-xs font-medium text-foreground">{i18n.t('servers.addAgent.port')}</span>
        <Input
          type="number"
          min={1}
          max={65535}
          bind:value={port}
          oninput={() => {
            createdResult = null
          }}
          disabled={creating || verifying}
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
            createdResult = null
          }}
          options={runtimeOptions}
          disabled={creating || verifying}
          ariaLabel={i18n.t('servers.addAgent.containerRuntime')}
        />
      </div>
    </div>

    <div class="flex flex-col gap-2.5 rounded-md border border-border bg-muted/30 p-3">
      {#if agentType === 'docker'}
        <label class="flex items-center gap-2 text-xs text-foreground cursor-pointer">
          <Checkbox
            bind:checked={nightly}
            onCheckedChange={() => {
              createdResult = null
            }}
            disabled={creating || verifying}
          />
          <span>{i18n.t('servers.addAgent.nightly')}</span>
        </label>
      {/if}
      <label class="flex items-center gap-2 text-xs text-foreground cursor-pointer">
        <Checkbox
          bind:checked={explicitOnly}
          onCheckedChange={() => {
            createdResult = null
          }}
          disabled={creating || verifying}
        />
        <span>{i18n.t('servers.addAgent.explicitOnly')}</span>
      </label>
      <label class="flex items-center gap-2 text-xs text-foreground cursor-pointer">
        <Checkbox bind:checked={addToConfig} disabled={creating || verifying} />
        <span>{i18n.t('servers.addAgent.addToConfig')}</span>
      </label>
    </div>

    {#if createdResult}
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
            onclick={() => createdResult && void copyCompose(createdResult.compose)}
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
        >{createdResult.compose}</pre>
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
      disabled={creating || verifying}
    >
      {i18n.t('dirtyGuard.cancel')}
    </Button>
    <Button
      variant={createdResult ? 'secondary' : 'default'}
      size="sm"
      onclick={() => void handleCreate()}
      disabled={creating || verifying}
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
      onclick={() => void handleVerify()}
      disabled={!createdResult || creating || verifying}
    >
      <ShieldCheck class="h-3.5 w-3.5" />
      {verifying ? i18n.t('servers.addAgent.verifying') : i18n.t('servers.addAgent.step2Verify')}
    </Button>
  {/snippet}
</Dialog>
