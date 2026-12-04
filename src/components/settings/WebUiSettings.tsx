import { Conditional } from 'juststore'
import { Link } from '@tanstack/react-router'
import { Globe, LayoutGrid, ListFilter, Moon, Palette, Sun } from 'lucide-react'
import { Suspense } from 'react'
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
import { type LanguagePreference, Trans, useLanguage, useTranslation } from '@/i18n'
import { store as routesStore } from '@/components/routes/store'

type SettingsSectionId =
  | 'settings-appearance'
  | 'settings-apps'
  | 'settings-routes-list'
  | 'settings-webui-route'

export default function WebUiSettings() {
  const { t } = useTranslation()
  const sections: SectionItem<SettingsSectionId>[] = [
    {
      id: 'settings-appearance',
      label: t('settings.sections.appearance'),
      Icon: Palette,
      show: true,
    },
    { id: 'settings-apps', label: t('settings.sections.apps'), Icon: LayoutGrid, show: true },
    {
      id: 'settings-routes-list',
      label: t('settings.sections.routesList'),
      Icon: ListFilter,
      show: true,
    },
    {
      id: 'settings-webui-route',
      label: t('settings.sections.webuiRoute'),
      Icon: Globe,
      show: true,
    },
  ]

  return (
    <div className="mx-auto flex h-full min-h-0 w-full max-w-7xl flex-col px-4 pt-2 sm:px-5 lg:px-8 lg:pt-4">
      <header className="mb-3 shrink-0 border-b border-border/60 px-0 py-4 lg:mb-4">
        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{t('settings.title')}</h1>
        <p className="mt-1.5 max-w-3xl text-sm text-muted-foreground lg:mt-2 lg:text-[0.9375rem] lg:leading-relaxed">
          <Trans
            i18nKey="settings.subtitle"
            components={[
              <code key="webui" className="rounded bg-muted px-1 font-mono text-xs" />,
              <Link
                key="config"
                to="/config"
                className="font-medium text-foreground underline-offset-4 hover:underline"
              />,
            ]}
          />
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
  const { t } = useTranslation()
  const { userTheme, setTheme } = useTheme()
  const { languagePreference, setLanguage, supportedLocales } = useLanguage()

  return (
    <FormSection
      id="settings-appearance"
      title={t('settings.appearance.title')}
      description={t('settings.appearance.description')}
    >
      <FieldGroup className="gap-6">
        <Field>
          <FieldTitle>{t('settings.appearance.colorTheme')}</FieldTitle>
          <RadioGroup
            className="flex flex-wrap gap-x-6 gap-y-2 pt-1"
            value={userTheme}
            onValueChange={value => setTheme(value as UserTheme)}
          >
            <RadioGroupField
              id="theme-light"
              value="light"
              label={t('settings.appearance.light')}
            />
            <RadioGroupField id="theme-dark" value="dark" label={t('settings.appearance.dark')} />
            <RadioGroupField
              id="theme-system"
              value="system"
              label={t('settings.appearance.system')}
            />
          </RadioGroup>
        </Field>

        <Field>
          <FieldTitle>{t('settings.appearance.language')}</FieldTitle>
          <RadioGroup
            className="flex flex-wrap gap-x-6 gap-y-2 pt-1"
            value={languagePreference}
            onValueChange={value => setLanguage(value as LanguagePreference)}
          >
            <RadioGroupField
              id="language-system"
              value="system"
              label={t('settings.appearance.languageSystem')}
            />
            {supportedLocales.map(locale => (
              <RadioGroupField
                key={locale.code}
                id={`language-${locale.code}`}
                value={locale.code}
                label={locale.nativeLabel}
              />
            ))}
          </RadioGroup>
        </Field>

        <StoreSwitchField
          state={store.ui.iconThemeAware}
          title={t('settings.appearance.themeAwareIcons')}
          labelPlacement="right"
          descriptionVariant="tooltip"
          description={
            <div className="max-w-xs space-y-2 text-xs">
              <p>{t('settings.appearance.themeAwareIconsDesc')}</p>
              <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-muted-foreground">
                <span className="rounded-md border border-border bg-muted px-1.5 py-0.5 text-foreground">
                  {t('settings.appearance.lightIcons')}
                </span>
                <span>
                  <Trans
                    i18nKey="settings.appearance.onDarkMode"
                    components={[<Moon key="moon" className="inline size-3 align-text-bottom" />]}
                  />
                </span>
              </p>
              <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-muted-foreground">
                <span className="rounded-md border border-border bg-muted px-1.5 py-0.5 text-foreground">
                  {t('settings.appearance.darkIcons')}
                </span>
                <span>
                  <Trans
                    i18nKey="settings.appearance.onLightMode"
                    components={[<Sun key="sun" className="inline size-3 align-text-bottom" />]}
                  />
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
  const { t } = useTranslation()
  const sortMethod = store.settings.sortMethod.use()
  const secondDriveOptions = store.settings.secondDriveOptions.use()

  return (
    <FormSection
      id="settings-apps"
      title={t('settings.apps.title')}
      description={t('settings.apps.description')}
    >
      <FieldGroup className="gap-6">
        <Field>
          <FieldTitle>{t('settings.apps.sortApps')}</FieldTitle>
          <RadioGroup
            className="grid max-w-xs gap-2 pt-1 sm:max-w-sm md:max-w-none"
            value={sortMethod}
            onValueChange={value => store.settings.sortMethod.set(value as typeof sortMethod)}
          >
            <RadioGroupField
              id="apps-sort-alpha"
              value="alphabetical"
              label={t('settings.apps.alphabetical')}
            />
            <RadioGroupField
              id="apps-sort-clicks"
              value="clicks"
              label={t('settings.apps.mostClicked')}
            />
            <RadioGroupField
              id="apps-sort-custom"
              value="custom"
              label={t('settings.apps.customOrder')}
            />
          </RadioGroup>
        </Field>

        <Conditional state={store.settings.secondDriveOptions} on={options => options.length > 0}>
          <StoreSelectField
            state={store.selectedSecondDrive}
            title={t('settings.apps.secondDrive')}
            description={t('settings.apps.secondDriveDesc')}
            options={[undefined, ...secondDriveOptions]}
            className="max-w-md"
            capitalizeSelectItems={false}
          />
        </Conditional>

        <StoreSwitchField
          state={store.ui.segmentedByCategories}
          title={t('settings.apps.segmentByCategories')}
          labelPlacement="right"
          description={t('settings.apps.segmentByCategoriesDesc')}
          descriptionVariant="tooltip"
        />

        <Conditional
          state={store.ui.showKeyboardHints}
          on={showKeyboardHints => !showKeyboardHints}
        >
          <Field>
            <FieldTitle>{t('settings.apps.keyboardHints')}</FieldTitle>
            <FieldDescription className="text-xs">
              {t('settings.apps.keyboardHintsDesc')}
            </FieldDescription>
            <Button
              variant="outline"
              size="sm"
              className="mt-2 w-fit"
              onClick={() => store.ui.showKeyboardHints.set(true)}
            >
              {t('settings.apps.showKeyboardHints')}
            </Button>
          </Field>
        </Conditional>
      </FieldGroup>
    </FormSection>
  )
}

const routesListToggles: {
  field: 'dockerOnly' | 'proxmoxOnly' | 'hideUnknown' | 'hideExcluded' | 'hideUptimebar'
  titleKey:
    | 'settings.routesList.dockerOnly'
    | 'settings.routesList.proxmoxOnly'
    | 'settings.routesList.hideUnknown'
    | 'settings.routesList.hideExcluded'
    | 'settings.routesList.hideUptimebar'
  descKey:
    | 'settings.routesList.dockerOnlyDesc'
    | 'settings.routesList.proxmoxOnlyDesc'
    | 'settings.routesList.hideUnknownDesc'
    | 'settings.routesList.hideExcludedDesc'
    | 'settings.routesList.hideUptimebarDesc'
}[] = [
  {
    field: 'dockerOnly',
    titleKey: 'settings.routesList.dockerOnly',
    descKey: 'settings.routesList.dockerOnlyDesc',
  },
  {
    field: 'proxmoxOnly',
    titleKey: 'settings.routesList.proxmoxOnly',
    descKey: 'settings.routesList.proxmoxOnlyDesc',
  },
  {
    field: 'hideUnknown',
    titleKey: 'settings.routesList.hideUnknown',
    descKey: 'settings.routesList.hideUnknownDesc',
  },
  {
    field: 'hideExcluded',
    titleKey: 'settings.routesList.hideExcluded',
    descKey: 'settings.routesList.hideExcludedDesc',
  },
  {
    field: 'hideUptimebar',
    titleKey: 'settings.routesList.hideUptimebar',
    descKey: 'settings.routesList.hideUptimebarDesc',
  },
]

function RoutesListSection() {
  const { t } = useTranslation()
  return (
    <FormSection
      id="settings-routes-list"
      title={t('settings.routesList.title')}
      description={t('settings.routesList.description')}
    >
      <FieldGroup className="gap-5">
        {routesListToggles.map(({ field, titleKey, descKey }) => (
          <StoreSwitchField
            key={field}
            state={routesStore.displaySettings[field]}
            title={t(titleKey)}
            labelPlacement="right"
            description={t(descKey)}
            descriptionVariant="inline"
          />
        ))}
      </FieldGroup>
    </FormSection>
  )
}

function GoDoxyWebUiRouteSection() {
  const { t } = useTranslation()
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
      title={t('settings.webuiRoute.title')}
      description={
        <Trans
          i18nKey="settings.webuiRoute.description"
          components={[<Link key="config" to="/config" />]}
        />
      }
    >
      {(!onMainConfig || isLoading) && (
        <p className="text-sm text-muted-foreground">{t('settings.webuiRoute.loadingConfig')}</p>
      )}
      {loadError && <FieldError>{loadError}</FieldError>}
      {onMainConfig && !isLoading && !loadError && <WebUiServerRouteForm />}
      {validateError && <GoDoxyErrorAlert title={t('common.validation')} err={validateError} />}
      <div className="flex flex-col gap-3 border-t border-border/50 pt-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <p className="text-xs text-muted-foreground">
          {t('settings.webuiRoute.savesWholeFile', { filename: activeFilename })}
        </p>
        <div className="flex shrink-0 items-center gap-2">
          <ConfigReloadButton
            variant="outline"
            size="sm"
            aria-label={t('settings.webuiRoute.reloadFromDisk')}
            title={t('settings.webuiRoute.reloadFromDisk')}
          />
          <ConfigSaveButton
            variant="default"
            size="sm"
            aria-label={t('settings.webuiRoute.saveConfig')}
            title={t('settings.webuiRoute.saveConfig')}
          />
        </div>
      </div>
    </FormSection>
  )
}
