import { createFileRoute } from '@tanstack/react-router'
import ConfigContent from '@/components/config_editor/ConfigContent'
import ConfigFilesListProvider from '@/components/config_editor/ConfigFilesListProvider'
import ConfigStateSyncronizer from '@/components/config_editor/ConfigStateSyncronizer'
import ConfigValidationError from '@/components/config_editor/ConfigValidationError'
import ConfigYAMLEditor from '@/components/config_editor/ConfigYAMLEditor'
import ConfigSidebar, { SidebarController } from '@/components/config_editor/Sidebar'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar'
import { useTranslation } from '@/i18n'

export const Route = createFileRoute('/config')({
  component: ConfigPage,
})

function ConfigPage() {
  const { t } = useTranslation()
  return (
    <SidebarProvider>
      <ConfigFilesListProvider />
      <ConfigStateSyncronizer />
      <SidebarController />
      <ConfigSidebar />
      <SidebarInset>
        <div className="w-full h-full px-4 md:grid md:grid-cols-2 xl:grid-cols-[3fr_2fr] gap-1">
          <ConfigContent className="w-full md:w-[3/5] h-full pb-4 pr-2 overflow-y-auto" />
          <Card className="hidden md:flex md:flex-col w-full md:w-[2/5] bg-transparent h-full overflow-hidden rounded-none border-0 border-l">
            <CardHeader className="shrink-0">
              <CardTitle>{t('config.yamlEditor.title')}</CardTitle>
            </CardHeader>
            <CardContent className="flex-1 min-h-0 overflow-hidden">
              <ConfigYAMLEditor className="ring-1 ring-inset ring-border" />
            </CardContent>
            <div data-slot="card-footer" className="border-t">
              <ConfigValidationError className="border-none rounded-none!" />
            </div>
          </Card>
          {/* 2/5 */}
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}
