import { Plus, RefreshCw } from 'lucide-react'
import { useEffect, useMemo } from 'react'
import { useI18n } from '@/components/i18n'
import { Dialog } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import type { Routes } from '@/types/godoxy'
import { configStore, routesConfigStore } from '../store'
import RouteEditFormDialogContent from './RouteEditFormDialog'

function removeAlias(route: Routes.Route | undefined): Routes.Route {
  if (!route) return {}
  return {
    ...route,
    alias: undefined,
  }
}

function removeAliasRecursively(routes: Routes.Routes | undefined): Routes.Routes {
  if (!routes) return {}
  return Object.fromEntries(Object.entries(routes).map(([key, value]) => [key, removeAlias(value)]))
}

export default function NewRouteForm({ isActive }: { isActive: boolean }) {
  const { t } = useI18n()
  const [config, setConfig] = routesConfigStore.configObject.useState()

  const routes = useMemo(() => (typeof config === 'object' ? config : {}), [config])
  useEffect(() => {
    if (!routes) {
      routesConfigStore.validateError.set(t('i18n_config.route_error_expecting_routes_object'))
    }
  }, [routes, t])

  const onSave = (route: Routes.Route) => {
    if (!route.alias) {
      // it should not happen because of form validation
      // but just in case
      routesConfigStore.validateError.set(t('i18n_config.route_error_alias_required'))
      return
    }
    setConfig({
      ...removeAliasRecursively(config),
      [route.alias]: removeAlias(route),
    })
  }

  return (
    <Dialog open={isActive} onOpenChange={open => !open && configStore.activeSection.reset()}>
      <RouteEditFormDialogContent
        route={{}}
        alias=""
        formatTitle={alias => (
          <div className="flex items-center gap-2">
            <Label className="text-muted-foreground">{t('i18n_config.route_new_title')}</Label>
            <span className="font-semibold">{alias}</span>
          </div>
        )}
        saveButtonIcon={Plus}
        saveButtonText={t('i18n_common.create')}
        onSave={route => {
          configStore.activeSection.reset()
          onSave(route)
        }}
        secondActionButtonIcon={RefreshCw}
        secondActionButtonText={t('i18n_common.reset')}
        secondActionButtonVariant="outline"
        onSecondAction={() => {}}
      />
    </Dialog>
  )
}
