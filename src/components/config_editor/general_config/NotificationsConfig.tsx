import { NamedListInput } from '@/components/form/NamedListInput'
import { useI18n } from '@/components/i18n'
import { ConfigSchema } from '@/types/godoxy'
import type { NotificationConfig } from '@/types/godoxy/config/notification'
import { configStore } from '../store'

export default function NotificationsConfigContent() {
  const { t } = useI18n()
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
      label={t('i18n_config.general_notifications')}
      keyField="provider"
      nameField="name"
      schema={ConfigSchema.definitions.Providers.properties.notification.items}
      value={config ?? []}
      onChange={setNotificationsConfig}
    />
  )
}
