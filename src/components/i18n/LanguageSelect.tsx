import { Languages } from 'lucide-react'
import { SYSTEM_PREFERENCE, useI18n } from '@/components/i18n'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

export default function LanguageSelect() {
  const { preference, languages, setLocale, t } = useI18n()

  if (languages.length < 2) {
    return null
  }

  const items = [
    { label: t('i18n_nav.language_system'), value: SYSTEM_PREFERENCE },
    ...languages.map(language => ({ label: language.name, value: language.id })),
  ]

  return (
    <Select
      items={items}
      value={preference}
      onValueChange={value => value && setLocale(String(value))}
    >
      <SelectTrigger
        size="sm"
        className="w-fit"
        aria-label={t('i18n_nav.language')}
        title={t('i18n_nav.language')}
      >
        <Languages className="size-4" />
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {items.map(item => (
          <SelectItem key={item.value} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
