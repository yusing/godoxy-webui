import { Languages } from 'lucide-react'
import { useI18n } from '@/components/i18n'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

export default function LanguageSelect() {
  const { locale, languages, setLocale, t } = useI18n()

  if (languages.length < 2) {
    return null
  }

  return (
    <Select
      items={languages.map(language => ({ label: language.name, value: language.id }))}
      value={locale}
      onValueChange={value => value && setLocale(value)}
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
        {languages.map(language => (
          <SelectItem key={language.id} value={language.id}>
            {language.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
