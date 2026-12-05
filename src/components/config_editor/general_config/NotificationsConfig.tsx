import { NamedListInput } from '@/components/form/NamedListInput'
import { ConfigSchema } from '@/types/godoxy'
import { useTranslation } from '@/i18n'
import type { NotificationConfig } from '@/types/godoxy/config/notification'
import { configStore } from '../store'

export default function NotificationsConfigContent() {
  const { t } = useTranslation()
  const [config, setConfig] = configStore.configObject.providers.notification.useState()

  const setNotificationsConfig = (cfg: NotificationConfig[]) => {
    if (cfg.length === 0) {
      setConfig(undefined)
    } else {
      setConfig(cfg)
    }
  }

  return (
    <NamedListInput
      label={t('config.sections.notifications')}
      keyField="provider"
      nameField="name"
      schema={ConfigSchema.definitions.Providers.properties.notification.items}
      value={config ?? []}
      onChange={setNotificationsConfig}
    />
  )
}
