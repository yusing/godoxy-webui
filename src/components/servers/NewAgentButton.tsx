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
import { useI18n } from '@/components/i18n'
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
import type { NewAgentRequest, NewAgentResponse } from '@/lib/api'
import { api } from '@/lib/api-client'
import { toastError } from '@/lib/toast'
import { applyAgentStore } from './AllSystemInfoProvider'
import { cn } from '@/lib/utils'
import Docker from '../svg/docker'
import Linux from '../svg/linux'
import { FieldGroup } from '../ui/field'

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
  const { t } = useI18n()
  const [open, setOpen] = useState(false)

  const agentTypes = [
    { type: 'docker', label: 'Docker', icon: <Docker colored /> },
    { type: 'system', label: t('i18n_servers.agent_type_system'), icon: <Linux /> },
  ]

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
        toast.success(t('i18n_common.copied_to_clipboard'))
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
        toast.success(t('i18n_servers.agent_added'), { description: res.message })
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
        {t('i18n_servers.add_agent')}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <div className="flex flex-col gap-2">
            <DialogTitle>{t('i18n_servers.add_new_agent')}</DialogTitle>
            <RenderWithUpdate state={form.type}>
              {(agentType, setAgentType) => (
                <>
                  <div className="grid grid-cols-2 mt-2 border rounded-md">
                    {agentTypes.map(({ type, label, icon }) => (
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
                          {label}
                        </div>
                        {type === agentType && <Check className="size-4" />}
                      </button>
                    ))}
                  </div>
                  <DialogDescription>
                    {t('i18n_servers.agent_must_be_running')}
                    <br /> {t('i18n_servers.copy_hint_prefix')}{' '}
                    {agentType === 'docker' ? (
                      <Code>compose.yml</Code>
                    ) : (
                      t('i18n_servers.shell_command')
                    )}{' '}
                    {t('i18n_servers.copy_hint_suffix')}
                  </DialogDescription>
                </>
              )}
            </RenderWithUpdate>
          </div>
        </DialogHeader>
        <FieldGroup className="gap-4">
          <StoreFormInputField
            state={form.name}
            orientation="horizontal"
            labelProps={{ className: minWidth }}
          />
          <StoreFormInputField
            state={form.host}
            title={t('i18n_servers.host_ip')}
            orientation="horizontal"
            labelProps={{ className: minWidth }}
          />
          <StoreFormInputField
            state={form.port}
            type="number"
            orientation="horizontal"
            labelProps={{ className: minWidth }}
          />
          <StoreFormRadioField
            state={form.container_runtime}
            title={t('i18n_servers.runtime')}
            options={['docker', 'podman']}
            labelProps={{ className: minWidth }}
          />
          <StoreCheckboxField
            state={states.addToConfig}
            title={t('i18n_servers.add_to_config')}
            descriptionVariant="tooltip"
            description={
              <div className="flex flex-col gap-1 text-nowrap">
                <span>
                  {t('i18n_servers.add_to_config_hint_prefix')} <Code>config.yml</Code>{' '}
                  {t('i18n_servers.add_to_config_hint_middle')} <Code>providers.agents</Code>.
                </span>
                <span>{t('i18n_servers.add_to_config_warning')}</span>
              </div>
            }
            labelProps={{ className: minWidth }}
          />
          <StoreCheckboxField
            state={states.explicitOnly}
            title={t('i18n_servers.explicit_only')}
            descriptionVariant="tooltip"
            description={
              <>
                {t('i18n_servers.explicit_only_hint_prefix')} <Code>proxy.*</Code>{' '}
                {t('i18n_servers.explicit_only_hint_suffix')}
              </>
            }
            labelProps={{ className: minWidth }}
          />
          <Conditional state={form.type} on={type => type === 'docker'}>
            <StoreFormCheckboxField
              state={form.nightly}
              title={t('i18n_servers.nightly')}
              descriptionVariant="tooltip"
              description={t('i18n_servers.nightly_description')}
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
                    ? t('i18n_servers.creating_certificates')
                    : t('i18n_servers.copy_target', {
                        target:
                          type === 'docker'
                            ? t('i18n_servers.docker_compose')
                            : t('i18n_servers.shell_command'),
                      })}
                </Button>
                <Button disabled={!agent || addLoading} onClick={form.handleSubmit(handleAddAgent)}>
                  {addLoading ? t('i18n_servers.adding') : t('i18n_servers.add_agent_button')}
                </Button>
              </>
            )}
          </Render>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
