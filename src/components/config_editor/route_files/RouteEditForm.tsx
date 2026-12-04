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
import { useI18n } from '@/components/i18n'
import { FormSection, SectionedForm, type SectionItem } from '@/components/SectionedForm'
import { Button, type buttonVariants } from '@/components/ui/button'
import { DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Separator } from '@/components/ui/separator'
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
  formatTitle: formatTitleProp,
  saveButtonIcon = Check,
  saveButtonText: saveButtonTextProp,
  secondActionButtonIcon = X,
  secondActionButtonText: secondActionButtonTextProp,
  secondActionButtonVariant = 'ghost',
  secondActionButtonClassName,
}: RouteEditFormProps) {
  const { t } = useI18n()
  const formatTitle =
    formatTitleProp ??
    ((_alias: string) => t('i18n_config.route_edit_title', { alias: _alias }))
  const saveButtonText = saveButtonTextProp ?? t('i18n_common.done')
  const secondActionButtonText = secondActionButtonTextProp ?? t('i18n_common.cancel')

  const details = configStore.routeDetails[alias]?.use()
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
        {
          id: 'general',
          label: t('i18n_config.route_section_general'),
          Icon: Route,
          show: true,
        },
        {
          id: 'fileserver',
          label: t('i18n_config.route_section_file_server'),
          Icon: Folders,
          show: showFileServer,
        },
        {
          id: 'http',
          label: t('i18n_config.route_section_http_config'),
          Icon: Settings,
          show: showHTTPConfig,
        },
        {
          id: 'ssl',
          label: t('i18n_config.route_section_ssl_config'),
          Icon: Lock,
          show: showSSLConfig,
        },
        {
          id: 'mtls',
          label: t('i18n_config.route_section_inbound_mtls'),
          Icon: Lock,
          show: showInboundMTLS,
        },
        {
          id: 'healthcheck',
          label: t('i18n_config.route_section_health_check'),
          Icon: Heart,
          show: true,
        },
        { id: 'proxmox', label: 'Proxmox', Icon: Server, show: showProxmox },
        {
          id: 'idlewatcher',
          label: 'Idlewatcher',
          Icon: Timer,
          show: showIdlewatcher,
        },
        {
          id: 'middlewares',
          label: t('i18n_config.route_section_middlewares'),
          Icon: Layers2,
          show: showMiddlewares,
        },
        {
          id: 'rules',
          label: t('i18n_config.route_section_rules'),
          Icon: Code,
          show: showRules,
        },
      ] as const,
    [
      t,
      showFileServer,
      showHTTPConfig,
      showSSLConfig,
      showInboundMTLS,
      showIdlewatcher,
      showMiddlewares,
      showRules,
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
              title={t('i18n_config.route_section_general')}
              description={t('i18n_config.route_section_general_description')}
              className={formSectionCN}
            >
              <RouteGeneralSection form={form} details={details} />
            </FormSection>

            {showFileServer && (
              <FormSection
                id="fileserver"
                title={t('i18n_config.route_section_file_server')}
                description={t('i18n_config.route_section_file_server_description')}
                className={formSectionCN}
              >
                <RouteFileServerSection form={form as FormStore<Routes.FileServerRoute>} />
              </FormSection>
            )}

            <FormSection
              id="http"
              title={t('i18n_config.route_section_http_config')}
              description={t('i18n_config.route_section_http_config_description')}
              className={formSectionCN}
            >
              <RouteHTTPConfigSection form={form as FormStore<Routes.ReverseProxyRoute>} />
            </FormSection>

            <FormSection
              id="ssl"
              title={t('i18n_config.route_section_ssl_config')}
              description={t('i18n_config.route_section_ssl_config_description')}
              className={formSectionCN}
            >
              <RouteSSLConfigSection form={form as FormStore<Routes.ReverseProxyRoute>} />
            </FormSection>

            <FormSection
              id="mtls"
              title={t('i18n_config.route_section_inbound_mtls')}
              description={t('i18n_config.route_section_inbound_mtls_description')}
              className={formSectionCN}
            >
              <RouteInboundMTLSSection
                form={form as FormStore<Routes.ReverseProxyRoute | Routes.FileServerRoute>}
              />
            </FormSection>

            <FormSection
              id="healthcheck"
              title={t('i18n_config.route_healthcheck_label')}
              description={t('i18n_config.route_section_healthcheck_description')}
              className={formSectionCN}
            >
              <RouteHealthcheckSection form={form} />
            </FormSection>

            <FormSection
              id="proxmox"
              title="Proxmox"
              description={t('i18n_config.route_section_proxmox_description')}
              className={formSectionCN}
            >
              <RouteProxmoxSection
                form={form as FormStore<Routes.ReverseProxyRoute>}
                details={details}
              />
            </FormSection>

            <FormSection
              id="idlewatcher"
              title="Idlewatcher"
              description={t('i18n_config.route_section_idlewatcher_description')}
              className={formSectionCN}
            >
              <RouteIdlewatcherSection
                form={form as FormStore<Routes.ReverseProxyRoute | Routes.StreamRoute>}
              />
            </FormSection>

            <FormSection
              id="middlewares"
              title={t('i18n_config.route_section_middlewares')}
              className={formSectionCN}
            >
              <RouteMiddlewaresSection
                state={(form as FormStore<Routes.ReverseProxyRoute>).middlewares}
              />
            </FormSection>

            <FormSection
              id="rules"
              title={t('i18n_config.route_section_rules')}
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
