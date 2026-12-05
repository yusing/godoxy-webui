import { Check, Plus } from 'lucide-react'
import {
  Conditional,
  createMixedState,
  Render,
  RenderWithUpdate,
  useForm,
  useMemoryStore,
} from 'juststore'
import { useState } from 'react'
import { toast } from 'sonner'
import { StoreCheckboxField, StoreFormCheckboxField } from '@/components/store/Checkbox'
import { StoreFormInputField } from '@/components/store/Input'
import { StoreFormRadioField } from '@/components/store/Radio'
import { Button } from '@/components/ui/button'
import Code from '@/components/ui/code'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Trans, useTranslation } from '@/i18n'
import type { NewAgentRequest, NewAgentResponse } from '@/lib/api'
import { api } from '@/lib/api-client'
import { toastError } from '@/lib/toast'
import { applyAgentStore } from './AllSystemInfoProvider'
import { cn } from '@/lib/utils'
import Docker from '../svg/docker'
import Linux from '../svg/linux'
import { FieldGroup } from '../ui/field'

const agentTypes = [
  {
    type: 'docker',
    labelKey: 'servers.addAgent.docker',
    icon: <Docker colored />,
  },
  {
    type: 'system',
    labelKey: 'servers.addAgent.system',
    icon: <Linux />,
  },
] as const

type VerifyAndStoreAgentParams = {
  request: Pick<NewAgentRequest, 'host' | 'port' | 'container_runtime'>
  agent: NewAgentResponse
  addToConfig: boolean
}

export async function verifyAndStoreAgent({
  request,
  agent,
  addToConfig,
}: VerifyAndStoreAgentParams) {
  const response = await api.agent.verify({
    host: `${request.host}:${request.port}`,
    ca: agent.ca,
    client: agent.client,
    container_runtime: request.container_runtime ?? 'docker',
    add_to_config: addToConfig,
  })

  applyAgentStore(response.data.agents)
  return response.data
}

const minWidth = 'min-w-[120px]'

export function AddAgentDialogButton({ className }: { className?: string }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)

  const form = useForm<NewAgentRequest>({
    name: '',
    host: '',
    port: 8890,
    nightly: false,
    container_runtime: 'docker',
    type: 'docker',
  })

  const states = useMemoryStore({
    explicitOnly: false,
    addToConfig: true,
    addLoading: false,
    copyLoading: false,
    agent: undefined as NewAgentResponse | undefined,
  })

  const buttonState = createMixedState(
    states.copyLoading,
    states.addLoading,
    states.agent,
    form.type
  )

  const handleCopyCompose = (request: NewAgentRequest) => {
    const req = { ...request }
    if (states.explicitOnly.value) {
      req.name += '!'
    }
    states.copyLoading.set(true)
    api.agent
      .create(req)
      .then(async res => {
        await navigator.clipboard.writeText(res.data.compose)
        toast.success(t('servers.addAgent.copiedToClipboard'))
        states.agent.set(res.data)
      })
      .catch(toastError)
      .finally(() => states.copyLoading.set(false))
  }

  const handleAddAgent = (request: NewAgentRequest) => {
    const agent = states.agent.value
    if (!agent) return
    states.addLoading.set(true)
    verifyAndStoreAgent({
      request,
      agent,
      addToConfig: states.addToConfig.value,
    })
      .then(res => {
        setOpen(false)
        toast.success(t('servers.addAgent.agentAdded'), { description: res.message })
      })
      .catch(toastError)
      .finally(() => states.addLoading.set(false))
  }

  return (
    <Dialog
      open={open}
      onOpenChange={nextOpen => {
        setOpen(nextOpen)
        if (!nextOpen) {
          states.agent.reset()
        }
      }}
    >
      <DialogTrigger render={<Button variant={'outline'} size="sm" className={className} />}>
        <Plus />
        {t('servers.addAgent.button')}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <div className="flex flex-col gap-2">
            <DialogTitle>{t('servers.addAgent.title')}</DialogTitle>
            <RenderWithUpdate state={form.type}>
              {(agentType, setAgentType) => (
                <>
                  <div className="grid grid-cols-2 mt-2 border rounded-md">
                    {agentTypes.map(({ type, labelKey, icon }) => (
                      <button
                        key={type}
                        type="button"
                        className={cn('px-3 py-1.5 flex items-center justify-between', {
                          'bg-accent/50 text-accent-foreground ring-1 rounded-md':
                            type === agentType,
                        })}
                        onClick={() => setAgentType(type as NewAgentRequest['type'])}
                      >
                        <div className="flex items-center gap-2">
                          {icon}
                          {t(labelKey)}
                        </div>
                        {type === agentType && <Check className="size-4" />}
                      </button>
                    ))}
                  </div>
                  <DialogDescription>
                    {t('servers.addAgent.descriptionLine1')}
                    <br />
                    {agentType === 'docker' ? (
                      <Trans
                        i18nKey="servers.addAgent.descriptionDocker"
                        components={[<Code key="compose">{null}</Code>]}
                      />
                    ) : (
                      t('servers.addAgent.descriptionShell')
                    )}
                  </DialogDescription>
                </>
              )}
            </RenderWithUpdate>
          </div>
        </DialogHeader>
        <FieldGroup className="gap-4">
          <StoreFormInputField
            state={form.name}
            title={t('servers.addAgent.name')}
            orientation="horizontal"
            labelProps={{ className: minWidth }}
          />
          <StoreFormInputField
            state={form.host}
            title={t('servers.addAgent.hostIp')}
            orientation="horizontal"
            labelProps={{ className: minWidth }}
          />
          <StoreFormInputField
            state={form.port}
            title={t('servers.addAgent.port')}
            type="number"
            orientation="horizontal"
            labelProps={{ className: minWidth }}
          />
          <StoreFormRadioField
            state={form.container_runtime}
            title={t('servers.addAgent.runtime')}
            options={['docker', 'podman']}
            labelProps={{ className: minWidth }}
          />
          <StoreCheckboxField
            state={states.addToConfig}
            title={t('servers.addAgent.addToConfig')}
            descriptionVariant="tooltip"
            description={
              <div className="flex flex-col gap-1 text-nowrap">
                <span>
                  <Trans
                    i18nKey="servers.addAgent.addToConfigDesc1"
                    components={[<Code key="cfg">{null}</Code>, <Code key="agents">{null}</Code>]}
                  />
                </span>
                <span>{t('servers.addAgent.addToConfigDesc2')}</span>
              </div>
            }
            labelProps={{ className: minWidth }}
          />
          <StoreCheckboxField
            state={states.explicitOnly}
            title={t('servers.addAgent.explicitOnly')}
            descriptionVariant="tooltip"
            description={
              <Trans
                i18nKey="servers.addAgent.explicitOnlyDesc"
                components={[<Code key="proxy">{null}</Code>]}
              />
            }
            labelProps={{ className: minWidth }}
          />
          <Conditional state={form.type} on={type => type === 'docker'}>
            <StoreFormCheckboxField
              state={form.nightly}
              title={t('servers.addAgent.nightly')}
              descriptionVariant="tooltip"
              description={t('servers.addAgent.nightlyDesc')}
              labelProps={{ className: minWidth }}
            />
          </Conditional>
        </FieldGroup>
        <DialogFooter>
          <Render state={buttonState}>
            {([copyLoading, addLoading, agent, type]) => (
              <>
                <Button
                  variant={'ghost'}
                  disabled={copyLoading}
                  onClick={form.handleSubmit(handleCopyCompose)}
                >
                  {copyLoading
                    ? t('servers.addAgent.creatingCerts')
                    : type === 'docker'
                      ? t('servers.addAgent.copyDockerCompose')
                      : t('servers.addAgent.copyShellCommand')}
                </Button>
                <Button disabled={!agent || addLoading} onClick={form.handleSubmit(handleAddAgent)}>
                  {addLoading ? t('servers.addAgent.adding') : t('servers.addAgent.addAgent')}
                </Button>
              </>
            )}
          </Render>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
