import {
  Check,
  Code,
  Folders,
  Heart,
  Lock,
  Route,
  Server,
  Settings,
  Layers2,
  Timer,
  X,
} from 'lucide-react'
import type { VariantProps } from 'class-variance-authority'
import type { FormState } from 'juststore'
import { type FormStore, Render, useForm } from 'juststore'
import { useEffect, useMemo } from 'react'
import { FormSection, SectionedForm, type SectionItem } from '@/components/SectionedForm'
import { Button, type buttonVariants } from '@/components/ui/button'
import { DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Separator } from '@/components/ui/separator'
import { useTranslation } from '@/i18n'
import { cn } from '@/lib/utils'
import type { Routes } from '@/types/godoxy'
import { configStore } from '../store'
import { RouteFileServerSection } from './RouteFileServerSection'
import { RouteGeneralSection } from './RouteGeneralSection'
import { RouteHealthcheckSection } from './RouteHealthcheckSection'
import { RouteHTTPConfigSection } from './RouteHTTPConfigSection'
import { RouteIdlewatcherSection } from './RouteIdlewatcherSection'
import { RouteInboundMTLSSection } from './RouteInboundMTLSSection'
import { RouteMiddlewaresSection } from './RouteMiddlewaresSection'
import { RouteProxmoxSection } from './RouteProxmoxSection'
import { RouteRulesSection } from './RouteRulesSection'
import RouteSSLConfigSection from './RouteSSLConfigSection'
import { isHTTP, isStream } from './utils'

export type RouteEditFormProps = {
  className?: string
  route: Routes.Route
  alias: string
  dialog?: boolean
  onSecondAction: (form: FormStore<Routes.Route>) => void
  onUpdate?: (route: Routes.Route) => void
  onSave: (route: Routes.Route) => void
  titlePortal?: (props: { children: React.ReactNode }) => React.ReactNode
  actionButtonsPortal?: (props: { children: React.ReactNode }) => React.ReactNode
  formatTitle?: (alias: string) => React.ReactNode
  saveButtonIcon?: React.ForwardRefExoticComponent<
    React.SVGProps<SVGSVGElement> & React.RefAttributes<SVGSVGElement>
  >
  saveButtonText?: string
  secondActionButtonIcon?: React.ForwardRefExoticComponent<
    React.SVGProps<SVGSVGElement> & React.RefAttributes<SVGSVGElement>
  >
  secondActionButtonText?: string
  secondActionButtonVariant?: VariantProps<typeof buttonVariants>['variant']
  secondActionButtonClassName?: string
}

type FormSectionId =
  | 'general'
  | 'fileserver'
  | 'http'
  | 'ssl'
  | 'mtls'
  | 'healthcheck'
  | 'proxmox'
  | 'idlewatcher'
  | 'middlewares'
  | 'rules'

export default function RouteEditForm({
  className,
  route,
  alias,
  dialog = false,
  onSecondAction,
  onUpdate,
  onSave,
  titlePortal: TitlePortal,
  actionButtonsPortal: ActionButtonsPortal,
  formatTitle = (_alias: string) => `Edit Route: ${_alias}`,
  saveButtonIcon = Check,
  saveButtonText = 'Done',
  secondActionButtonIcon = X,
  secondActionButtonText = 'Cancel',
  secondActionButtonVariant = 'ghost',
  secondActionButtonClassName,
}: RouteEditFormProps) {
  const details = configStore.routeDetails[alias]?.use()
  const { t } = useTranslation()
  const scheme = route.scheme ?? details?.scheme
  const host = 'host' in route ? route.host : undefined
  const port = 'port' in route ? route.port : undefined
  const form = useForm<Routes.Route>({
    ...route,
    alias,
    scheme,
    host,
    port,
  } as Routes.Route)

  useEffect(() => {
    if (onUpdate) {
      const unsubscribe = form.subscribe(onUpdate)
      return unsubscribe
    }
    return undefined
  }, [onUpdate, form])

  const formScheme = form.scheme as FormState<string | undefined>
  const currentScheme = (formScheme.use() ?? details?.scheme) || 'http'
  const showFileServer = currentScheme === 'fileserver'
  const showHTTPConfig = isHTTP(currentScheme)
  const showSSLConfig = currentScheme === 'https'
  const showInboundMTLS = isHTTP(currentScheme) || currentScheme === 'fileserver'
  const showProxmox = true
  const showIdlewatcher = isHTTP(currentScheme) || isStream(currentScheme)
  const showMiddlewares = isHTTP(currentScheme)
  const showRules = isHTTP(currentScheme)

  const sections: SectionItem<FormSectionId>[] = useMemo(
    () =>
      [
        { id: 'general', label: t('config.routeFiles.sections.general'), Icon: Route, show: true },
        {
          id: 'fileserver',
          label: t('config.routeFiles.sections.fileServer'),
          Icon: Folders,
          show: showFileServer,
        },
        {
          id: 'http',
          label: t('config.routeFiles.sections.httpConfig'),
          Icon: Settings,
          show: showHTTPConfig,
        },
        {
          id: 'ssl',
          label: t('config.routeFiles.sections.sslConfig'),
          Icon: Lock,
          show: showSSLConfig,
        },
        {
          id: 'mtls',
          label: t('config.routeFiles.sections.inboundMtls'),
          Icon: Lock,
          show: showInboundMTLS,
        },
        {
          id: 'healthcheck',
          label: t('config.routeFiles.sections.healthcheck'),
          Icon: Heart,
          show: true,
        },
        {
          id: 'proxmox',
          label: t('config.routeFiles.sections.proxmox'),
          Icon: Server,
          show: showProxmox,
        },
        {
          id: 'idlewatcher',
          label: t('config.routeFiles.sections.idlewatcher'),
          Icon: Timer,
          show: showIdlewatcher,
        },
        {
          id: 'middlewares',
          label: t('config.routeFiles.sections.middlewares'),
          Icon: Layers2,
          show: showMiddlewares,
        },
        {
          id: 'rules',
          label: t('config.routeFiles.sections.rules'),
          Icon: Code,
          show: showRules,
        },
      ] as const,
    [
      showFileServer,
      showHTTPConfig,
      showSSLConfig,
      showInboundMTLS,
      showIdlewatcher,
      showMiddlewares,
      showRules,
      t,
    ]
  )

  const SaveButtonIcon = saveButtonIcon
  const SecondActionButtonIcon = secondActionButtonIcon

  const actionButtons = (
    <div className="flex gap-2">
      <Button
        type="button"
        variant={secondActionButtonVariant}
        size="sm"
        onClick={() => onSecondAction(form)}
        className={secondActionButtonClassName}
      >
        <SecondActionButtonIcon className="size-4" />
        {secondActionButtonText}
      </Button>
      <Button type="submit" size="sm">
        <SaveButtonIcon className="size-4" />
        {saveButtonText}
      </Button>
    </div>
  )

  const formSectionCN = ''

  return (
    <form
      onSubmit={form.handleSubmit(values => {
        onSave(values)
        form.reset()
      })}
      className={cn('flex flex-col gap-4 h-full min-h-0', !dialog && '-mx-1')}
    >
      {dialog && formatTitle && (
        <>
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between gap-4">
              <Render state={form.alias}>
                {_alias => <span>{formatTitle(_alias ?? '')}</span>}
              </Render>
              {actionButtons}
            </DialogTitle>
          </DialogHeader>
          <Separator />
        </>
      )}
      {!dialog && formatTitle && TitlePortal && (
        <Render state={form.alias}>
          {_alias => <TitlePortal>{formatTitle(_alias ?? '')}</TitlePortal>}
        </Render>
      )}
      {!dialog && ActionButtonsPortal && <ActionButtonsPortal>{actionButtons}</ActionButtonsPortal>}

      <SectionedForm<FormSectionId>
        sections={sections}
        defaultSection="general"
        dialog={dialog}
        className="pr-2 snap-y snap-mandatory scroll-smooth"
      >
        {({ contentRef }) => (
          <div
            ref={contentRef}
            className={cn('min-w-0 min-h-0 overflow-y-auto flex flex-col gap-4', className)}
          >
            <FormSection
              id="general"
              title={t('config.routeFiles.sections.general')}
              description={t('config.routeFiles.sectionDescs.general')}
              className={formSectionCN}
            >
              <RouteGeneralSection form={form} details={details} />
            </FormSection>

            {showFileServer && (
              <FormSection
                id="fileserver"
                title={t('config.routeFiles.sections.fileServer')}
                description={t('config.routeFiles.sectionDescs.fileServer')}
                className={formSectionCN}
              >
                <RouteFileServerSection form={form as FormStore<Routes.FileServerRoute>} />
              </FormSection>
            )}

            <FormSection
              id="http"
              title={t('config.routeFiles.sections.httpConfig')}
              description={t('config.routeFiles.sectionDescs.httpConfig')}
              className={formSectionCN}
            >
              <RouteHTTPConfigSection form={form as FormStore<Routes.ReverseProxyRoute>} />
            </FormSection>

            <FormSection
              id="ssl"
              title={t('config.routeFiles.sections.sslConfig')}
              description={t('config.routeFiles.sectionDescs.sslConfig')}
              className={formSectionCN}
            >
              <RouteSSLConfigSection form={form as FormStore<Routes.ReverseProxyRoute>} />
            </FormSection>

            <FormSection
              id="mtls"
              title={t('config.routeFiles.sections.inboundMtls')}
              description={t('config.routeFiles.sectionDescs.inboundMtls')}
              className={formSectionCN}
            >
              <RouteInboundMTLSSection
                form={form as FormStore<Routes.ReverseProxyRoute | Routes.FileServerRoute>}
              />
            </FormSection>

            <FormSection
              id="healthcheck"
              title={t('config.routeFiles.sections.healthcheck')}
              description={t('config.routeFiles.sectionDescs.healthcheck')}
              className={formSectionCN}
            >
              <RouteHealthcheckSection form={form} />
            </FormSection>

            <FormSection
              id="proxmox"
              title={t('config.routeFiles.sections.proxmox')}
              description={t('config.routeFiles.sectionDescs.proxmox')}
              className={formSectionCN}
            >
              <RouteProxmoxSection
                form={form as FormStore<Routes.ReverseProxyRoute>}
                details={details}
              />
            </FormSection>

            <FormSection
              id="idlewatcher"
              title={t('config.routeFiles.sections.idlewatcher')}
              description={t('config.routeFiles.sectionDescs.idlewatcher')}
              className={formSectionCN}
            >
              <RouteIdlewatcherSection
                form={form as FormStore<Routes.ReverseProxyRoute | Routes.StreamRoute>}
              />
            </FormSection>

            <FormSection
              id="middlewares"
              title={t('config.routeFiles.sections.middlewares')}
              className={formSectionCN}
            >
              <RouteMiddlewaresSection
                state={(form as FormStore<Routes.ReverseProxyRoute>).middlewares}
              />
            </FormSection>

            <FormSection
              id="rules"
              title={t('config.routeFiles.sections.rules')}
              className={formSectionCN}
            >
              <RouteRulesSection rules={form.rules} />
            </FormSection>
          </div>
        )}
      </SectionedForm>
    </form>
  )
}
