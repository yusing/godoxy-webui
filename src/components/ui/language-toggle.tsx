import { Check, Languages } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useLanguage, useTranslation } from '@/i18n'

export function LanguageToggle() {
  const { t } = useTranslation()
  const { languagePreference, setLanguage, supportedLocales } = useLanguage()

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            aria-label={t('nav.language')}
            title={t('nav.language')}
          />
        }
      >
        <Languages className="h-[1.2rem] w-[1.2rem]" />
        <span className="sr-only">{t('nav.language')}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={6} className="min-w-40">
        <DropdownMenuItem
          onClick={() => setLanguage('system')}
          className="flex items-center justify-between gap-2"
        >
          <span>{t('settings.appearance.languageSystem')}</span>
          {languagePreference === 'system' && <Check className="size-4 text-primary" />}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        {supportedLocales.map(locale => (
          <DropdownMenuItem
            key={locale.code}
            onClick={() => setLanguage(locale.code)}
            className="flex items-center justify-between gap-2"
          >
            <span>{locale.nativeLabel}</span>
            {languagePreference === locale.code && <Check className="size-4 text-primary" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
