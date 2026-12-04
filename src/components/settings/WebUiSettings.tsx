import { Conditional } from 'juststore'
import { Link } from '@tanstack/react-router'
import { Globe, LayoutGrid, ListFilter, Moon, Palette, Sun } from 'lucide-react'
import { Suspense, useMemo } from 'react'
import { type I18nContextValue, useI18n } from '@/components/i18n'
import LanguageSelect from '@/components/i18n/LanguageSelect'
import { type UserTheme, useTheme } from '@/components/ThemeProvider'
import ConfigReloadButton from '@/components/config_editor/ConfigReloadButton'
import ConfigSaveButton from '@/components/config_editor/ConfigSaveButton'
import WebUiServerRouteForm from '@/components/settings/WebUiServerRouteForm'
import { configStore } from '@/components/config_editor/store'
import { GoDoxyErrorAlert } from '@/components/GoDoxyError'
import SystemStatsProvider from '@/components/home/SystemStatsProvider'
import { store } from '@/components/home/store'
import { FormSection, SectionedForm, type SectionItem } from '@/components/SectionedForm'
import { StoreSelectField } from '@/components/store/Select'
import { StoreSwitchField } from '@/components/store/Switch'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldGroup, FieldTitle } from '@/components/ui/field'
import { RadioGroup, RadioGroupField } from '@/components/ui/radio-group'
import { store as routesStore } from '@/components/routes/store'

type SettingsSectionId =
  | 'settings-appearance'
  | 'settings-apps'
  | 'settings-routes-list'
  | 'settings-webui-route'

function settingsSections(t: I18nContextValue['t']): SectionItem<SettingsSectionId>[] {
  return [
    {
      id: 'settings-appearance',
      label: t('i18n_servers.appearance'),
      Icon: Palette,
      show: true,
    },
    {
      id: 'settings-apps',
      label: t('i18n_servers.apps_dashboard'),
      Icon: LayoutGrid,
      show: true,
    },
    {
      id: 'settings-routes-list',
      label: t('i18n_servers.routes_list'),
      Icon: ListFilter,
      show: true,
    },
    {
      id: 'settings-webui-route',
      label: t('i18n_servers.webui_route'),
      Icon: Globe,
      show: true,
    },
  ]
}

export default function WebUiSettings() {
  const { t } = useI18n()
  const sections = useMemo(() => settingsSections(t), [t])

  return (
    <div className="mx-auto flex h-full min-h-0 w-full max-w-7xl flex-col px-4 pt-2 sm:px-5 lg:px-8 lg:pt-4">
      <header className="mb-3 shrink-0 border-b border-border/60 px-0 py-4 lg:mb-4">
        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
          {t('i18n_nav.settings')}
        </h1>
        <p className="mt-1.5 max-w-3xl text-sm text-muted-foreground lg:mt-2 lg:text-[0.9375rem] lg:leading-relaxed">
          {t('i18n_servers.settings_intro_prefix')}
          <code className="rounded bg-muted px-1 font-mono text-xs">webui</code>{' '}
          {t('i18n_servers.settings_intro_in')}{' '}
          <Link
            to="/config"
            className="font-medium text-foreground underline-offset-4 hover:underline"
          >
            {t('i18n_nav.config')}
          </Link>
          {t('i18n_servers.settings_intro_suffix')}
        </p>
      </header>

      <Suspense>
        <SystemStatsProvider />
      </Suspense>

      <SectionedForm<SettingsSectionId>
        sections={sections}
        defaultSection="settings-appearance"
        className="min-h-0 pr-2 snap-y snap-mandatory scroll-smooth"
      >
        {({ contentRef }) => (
          <div
            ref={contentRef}
            className="flex min-h-0 min-w-0 flex-col gap-4 overflow-y-auto pb-8"
          >
            <AppearanceSection />
            <AppsDashboardSection />
            <RoutesListSection />
            <GoDoxyWebUiRouteSection />
          </div>
        )}
      </SectionedForm>
    </div>
  )
}

function AppearanceSection() {
  const { languages, t } = useI18n()
  const { userTheme, setTheme } = useTheme()

  return (
    <FormSection
      id="settings-appearance"
      title={t('i18n_servers.appearance')}
      description={t('i18n_servers.appearance_description')}
    >
      <FieldGroup className="gap-6">
        <Field>
          <FieldTitle>{t('i18n_servers.color_theme')}</FieldTitle>
          <RadioGroup
            className="flex flex-wrap gap-x-6 gap-y-2 pt-1"
            value={userTheme}
            onValueChange={value => setTheme(value as UserTheme)}
          >
            <RadioGroupField id="theme-light" value="light" label={t('i18n_nav.theme_light')} />
            <RadioGroupField id="theme-dark" value="dark" label={t('i18n_nav.theme_dark')} />
            <RadioGroupField id="theme-system" value="system" label={t('i18n_nav.theme_system')} />
          </RadioGroup>
        </Field>

        {languages.length > 1 && (
          <Field>
            <FieldTitle>{t('i18n_nav.language')}</FieldTitle>
            <div className="pt-1">
              <LanguageSelect />
            </div>
          </Field>
        )}

        <StoreSwitchField
          state={store.ui.iconThemeAware}
          title={t('i18n_servers.theme_aware_icons')}
          labelPlacement="right"
          descriptionVariant="tooltip"
          description={
            <div className="max-w-xs space-y-2 text-xs">
              <p>{t('i18n_servers.theme_aware_icons_description')}</p>
              <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-muted-foreground">
                <span className="rounded-md border border-border bg-muted px-1.5 py-0.5 text-foreground">
                  {t('i18n_servers.light_icons')}
                </span>
                <span>
                  {t('i18n_servers.on')} <Moon className="inline size-3 align-text-bottom" />{' '}
                  {t('i18n_servers.dark_mode')}
                </span>
              </p>
              <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-muted-foreground">
                <span className="rounded-md border border-border bg-muted px-1.5 py-0.5 text-foreground">
                  {t('i18n_servers.dark_icons')}
                </span>
                <span>
                  {t('i18n_servers.on')} <Sun className="inline size-3 align-text-bottom" />{' '}
                  {t('i18n_servers.light_mode')}
                </span>
              </p>
            </div>
          }
        />
      </FieldGroup>
    </FormSection>
  )
}

function AppsDashboardSection() {
  const { t } = useI18n()
  const sortMethod = store.settings.sortMethod.use()
  const secondDriveOptions = store.settings.secondDriveOptions.use()

  return (
    <FormSection
      id="settings-apps"
      title={t('i18n_servers.apps_dashboard')}
      description={t('i18n_servers.apps_dashboard_description')}
    >
      <FieldGroup className="gap-6">
        <Field>
          <FieldTitle>{t('i18n_servers.sort_apps')}</FieldTitle>
          <RadioGroup
            className="grid max-w-xs gap-2 pt-1 sm:max-w-sm md:max-w-none"
            value={sortMethod}
            onValueChange={value => store.settings.sortMethod.set(value as typeof sortMethod)}
          >
            <RadioGroupField
              id="apps-sort-alpha"
              value="alphabetical"
              label={t('i18n_servers.sort_alphabetical')}
            />
            <RadioGroupField
              id="apps-sort-clicks"
              value="clicks"
              label={t('i18n_servers.sort_most_clicked')}
            />
            <RadioGroupField
              id="apps-sort-custom"
              value="custom"
              label={t('i18n_servers.sort_custom_order')}
            />
          </RadioGroup>
        </Field>

        <Conditional state={store.settings.secondDriveOptions} on={options => options.length > 0}>
          <StoreSelectField
            state={store.selectedSecondDrive}
            title={t('i18n_servers.second_drive')}
            description={t('i18n_servers.second_drive_description')}
            options={[undefined, ...secondDriveOptions]}
            className="max-w-md"
            capitalizeSelectItems={false}
          />
        </Conditional>

        <StoreSwitchField
          state={store.ui.segmentedByCategories}
          title={t('i18n_servers.segment_by_categories')}
          labelPlacement="right"
          description={t('i18n_servers.segment_by_categories_description')}
          descriptionVariant="tooltip"
        />

        <Conditional
          state={store.ui.showKeyboardHints}
          on={showKeyboardHints => !showKeyboardHints}
        >
          <Field>
            <FieldTitle>{t('i18n_servers.keyboard_hints')}</FieldTitle>
            <FieldDescription className="text-xs">
              {t('i18n_servers.keyboard_hints_description')}
            </FieldDescription>
            <Button
              variant="outline"
              size="sm"
              className="mt-2 w-fit"
              onClick={() => store.ui.showKeyboardHints.set(true)}
            >
              {t('i18n_servers.show_keyboard_hints')}
            </Button>
          </Field>
        </Conditional>
      </FieldGroup>
    </FormSection>
  )
}

type RoutesListToggle = {
  field: 'dockerOnly' | 'proxmoxOnly' | 'hideUnknown' | 'hideExcluded' | 'hideUptimebar'
  title: string
  description: string
}

function routesListToggles(t: I18nContextValue['t']): RoutesListToggle[] {
  return [
    {
      field: 'dockerOnly',
      title: t('i18n_servers.routes_docker_only'),
      description: t('i18n_servers.routes_docker_only_desc'),
    },
    {
      field: 'proxmoxOnly',
      title: t('i18n_servers.routes_proxmox_only'),
      description: t('i18n_servers.routes_proxmox_only_desc'),
    },
    {
      field: 'hideUnknown',
      title: t('i18n_servers.routes_hide_unknown'),
      description: t('i18n_servers.routes_hide_unknown_desc'),
    },
    {
      field: 'hideExcluded',
      title: t('i18n_servers.routes_hide_excluded'),
      description: t('i18n_servers.routes_hide_excluded_desc'),
    },
    {
      field: 'hideUptimebar',
      title: t('i18n_servers.routes_hide_uptimebar'),
      description: t('i18n_servers.routes_hide_uptimebar_desc'),
    },
  ]
}

function RoutesListSection() {
  const { t } = useI18n()

  return (
    <FormSection
      id="settings-routes-list"
      title={t('i18n_servers.routes_list')}
      description={t('i18n_servers.routes_list_description')}
    >
      <FieldGroup className="gap-5">
        {routesListToggles(t).map(({ field, title, description }) => (
          <StoreSwitchField
            key={field}
            state={routesStore.displaySettings[field]}
            title={title}
            labelPlacement="right"
            description={description}
            descriptionVariant="inline"
          />
        ))}
      </FieldGroup>
    </FormSection>
  )
}

function GoDoxyWebUiRouteSection() {
  const { t } = useI18n()
  const onMainConfig = configStore.activeFile.useCompute(
    f => f.type === 'config' && f.filename === 'config.yml'
  )
  const activeFilename = configStore.activeFile.useCompute(f => f.filename)
  const isLoading = configStore.isLoading.use()
  const loadError = configStore.error.use()
  const validateError = configStore.validateError.use()

  return (
    <FormSection
      id="settings-webui-route"
      title={t('i18n_servers.webui_route')}
      description={
        <>
          {t('i18n_servers.webui_route_description_prefix')}{' '}
          <Link to="/config">{t('i18n_nav.config')}</Link>{' '}
          {t('i18n_servers.webui_route_description_suffix')}
        </>
      }
    >
      {(!onMainConfig || isLoading) && (
        <p className="text-sm text-muted-foreground">{t('i18n_servers.loading_configuration')}</p>
      )}
      {loadError && <FieldError>{loadError}</FieldError>}
      {onMainConfig && !isLoading && !loadError && <WebUiServerRouteForm />}
      {validateError && (
        <GoDoxyErrorAlert title={t('i18n_servers.validation')} err={validateError} />
      )}
      <div className="flex flex-col gap-3 border-t border-border/50 pt-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <p className="text-xs text-muted-foreground">
          {t('i18n_servers.saves_active_file', { filename: activeFilename })}
        </p>
        <div className="flex shrink-0 items-center gap-2">
          <ConfigReloadButton
            variant="outline"
            size="sm"
            aria-label={t('i18n_servers.reload_from_disk')}
            title={t('i18n_servers.reload_from_disk')}
          />
          <ConfigSaveButton
            variant="default"
            size="sm"
            aria-label={t('i18n_servers.save_configuration')}
            title={t('i18n_servers.save_configuration')}
          />
        </div>
      </div>
    </FormSection>
  )
}
