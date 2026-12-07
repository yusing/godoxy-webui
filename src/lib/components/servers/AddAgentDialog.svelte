<script lang="ts">
  import { i18n } from '@/i18n/index.svelte'
  import type { Agent, AgentContainerRuntime, PEMPairResponse } from '@/lib/api'
  import { api, normalizeGoDoxyError } from '@/lib/api-client'
  import type { GoDoxyErrorInput } from '@/lib/components/shell/error-tree'
  import { toast } from '@/lib/ui'
  import AddAgentDialogView from './AddAgentDialogView.svelte'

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

<AddAgentDialogView
  bind:open
  onOpenChange={(next) => {
    if (!next) {
      resetForm()
    }
  }}
  bind:agentType
  bind:name
  bind:host
  bind:port
  bind:containerRuntime
  bind:nightly
  bind:explicitOnly
  bind:addToConfig
  {creating}
  {verifying}
  {copied}
  {error}
  generated={createdResult?.compose ?? null}
  onEdit={() => {
    createdResult = null
  }}
  onCreate={() => void handleCreate()}
  onVerify={() => void handleVerify()}
  onCopy={() => createdResult && void copyCompose(createdResult.compose)}
/>
