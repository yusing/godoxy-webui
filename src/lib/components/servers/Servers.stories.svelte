<script module lang="ts">
  import { defineMeta } from '@storybook/sveltekit'
  import type { Agent, SystemInfo } from '@/lib/api'
  import { Button, toast } from '@/lib/ui'
  import AddAgentDialog from './AddAgentDialog.svelte'
  import ServerTelemetryWorkspace from './ServerTelemetryWorkspace.svelte'
  import { MAIN_SERVER_KEY, ServersContext, setServersContext } from './servers-store.svelte'
  import ServersSidebar from './ServersSidebar.svelte'

  const { Story } = defineMeta({
    title: 'Servers/Agents & Telemetry',
    tags: ['autodocs'],
  })
</script>

<script lang="ts">
  let addOpen = $state(false)
  let selectedAgent = $state<string | null>(null)

  const nowSec = Math.floor(Date.now() / 1000)

  const agents: Agent[] = [
    {
      name: 'nas-01',
      addr: '10.0.1.50:8890',
      runtime: 'docker',
      supports_tcp_stream: true,
      supports_udp_stream: true,
      version: 'v0.20.1',
    },
    {
      name: 'gpu-worker',
      addr: '10.0.1.64:8890',
      runtime: 'podman',
      supports_tcp_stream: true,
      supports_udp_stream: false,
      version: 'v0.20.1',
    },
  ]

  const mainInfo: SystemInfo = {
    timestamp: nowSec,
    cpu_average: 18.4,
    memory: {
      total: 32 * 1024 ** 3,
      available: 21 * 1024 ** 3,
      used: 11 * 1024 ** 3,
      used_percent: 34.4,
    },
    disks: {
      '/': {
        path: '/',
        fstype: 'ext4',
        total: 512 * 1024 ** 3,
        free: 310 * 1024 ** 3,
        used: 202 * 1024 ** 3,
        used_percent: 39.5,
        inodesUsedPercent: 12.1,
      },
    },
    disks_io: {},
    network: {
      bytes_recv: 12_400_000_000,
      bytes_sent: 8_900_000_000,
      download_speed: 4_850_000,
      upload_speed: 1_920_000,
    },
    sensors: [{ name: 'k10temp_tctl', temperature: 44.5, high: 85, critical: 95 }],
    gpus: null,
  }

  const nasInfo: SystemInfo = {
    ...mainInfo,
    cpu_average: 62.1,
    memory: {
      total: 64 * 1024 ** 3,
      available: 16 * 1024 ** 3,
      used: 48 * 1024 ** 3,
      used_percent: 75.0,
    },
    disks: {
      '/': {
        path: '/',
        fstype: 'zfs',
        total: 16 * 1024 ** 4,
        free: 4.2 * 1024 ** 4,
        used: 11.8 * 1024 ** 4,
        used_percent: 73.8,
        inodesUsedPercent: 28.4,
      },
    },
    sensors: [{ name: 'coretemp_package_id_0', temperature: 58.2, high: 85, critical: 100 }],
  }

  const gpuInfo: SystemInfo = {
    ...mainInfo,
    cpu_average: 84.7,
    memory: {
      total: 128 * 1024 ** 3,
      available: 24 * 1024 ** 3,
      used: 104 * 1024 ** 3,
      used_percent: 81.2,
    },
    sensors: [{ name: 'coretemp_package_id_0', temperature: 79.4, high: 85, critical: 100 }],
    gpus: [
      {
        name: 'NVIDIA RTX 4090',
        engines: { Render: 88, Video: 42 },
      },
    ],
  }

  const serversCtx = new ServersContext()
  serversCtx.mainServerDisplayName = 'GoDoxy Main'
  serversCtx.agents = agents
  for (const ag of agents) {
    serversCtx.agentsByName.set(ag.name, ag)
  }
  serversCtx.systemInfoByAgent.set(MAIN_SERVER_KEY, mainInfo)
  serversCtx.systemInfoByAgent.set('nas-01', nasInfo)
  serversCtx.systemInfoByAgent.set('gpu-worker', gpuInfo)
  serversCtx.loaded = true
  setServersContext(serversCtx)
</script>

<Story name="ServersSidebar">
  <div class="h-[540px] w-80 overflow-hidden rounded-lg border bg-card">
    <ServersSidebar {selectedAgent} onAddAgent={() => (addOpen = true)} />
    <AddAgentDialog bind:open={addOpen} onAgentAdded={() => toast.success('Agent added')} />
  </div>
</Story>

<Story name="AddAgentDialog">
  <div>
    <Button variant="outline" onclick={() => (addOpen = true)}>Open Add Agent Dialog</Button>
    <AddAgentDialog bind:open={addOpen} />
  </div>
</Story>

<Story name="ServerTelemetryWorkspace">
  <div class="max-w-5xl rounded-lg border bg-background">
    <ServerTelemetryWorkspace agent={null} />
  </div>
</Story>
