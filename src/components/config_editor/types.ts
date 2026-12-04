import { Code, Route } from 'lucide-react'

export const fileTypeLabels = {
  config: { label: 'i18n_config.file_type_config', value: 'config', icon: Code },
  provider: { label: 'i18n_config.file_type_provider', value: 'provider', icon: Route },
  middleware: { label: 'i18n_config.file_type_middleware', value: 'middleware', icon: Code },
} as const
