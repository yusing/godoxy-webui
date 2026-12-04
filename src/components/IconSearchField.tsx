import { AlertCircle, ImageOff } from 'lucide-react'
import { type FormState, type MemoryStore, RenderWithUpdate, useMemoryStore } from 'juststore'
import { type ReactNode, useEffect, useMemo } from 'react'
import { useAsync } from 'react-use'
import type { IconMetaSearch } from '@/lib/api'
import { api } from '@/lib/api-client'
import { useI18n } from '@/components/i18n'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { cn } from '@/lib/utils'
import { AppIcon } from './AppIcon'
import LoadingRing from './LoadingRing'
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from './ui/command'

export function isIconURL(value: string | undefined | null): value is string {
  if (!value) return false
  if (value.startsWith('http://') || value.startsWith('https://') || value.startsWith('/')) {
    return value.length > 1
  }
  return /^@(?:selfhst|walkxcode|target)\/.+\.(?:svg|png|webp)$/i.test(value)
}

// Utilities to construct icon URLs similar to the old Chakra version
function iconURL(metadata: IconMetaSearch) {
  if (metadata.SVG) return `${metadata.Source}/${metadata.Ref}.svg`
  if (metadata.WebP) return `${metadata.Source}/${metadata.Ref}.webp`
  return `${metadata.Source}/${metadata.Ref}.png`
}

function iconURLVariant(metadata: IconMetaSearch, variant: 'light' | 'dark') {
  return `${metadata.Source}/${metadata.Ref}-${variant}.${metadata.SVG ? 'svg' : metadata.WebP ? 'webp' : 'png'}`
}

const catalogRefPattern = /^@(?:selfhst|walkxcode)\/(.+?)(?:-(?:light|dark))?\.(?:svg|webp|png)$/i

/**
 * Turns a saved icon value into the keyword the search API understands: catalog
 * icons search by their bare reference, everything else stays untouched so a
 * pasted URL is not rewritten.
 */
export function asSearchValue(fullValue: string) {
  return catalogRefPattern.exec(fullValue)?.[1] ?? fullValue
}

type IconSearchFieldProps = {
  state: FormState<string>
  className?: string
}

type IconSearchFieldState = {
  searchValue: string
  currentIcon: IconMetaSearch | null
  variant: 'dark' | 'light' | null
}

function getDisplayValue(state: IconSearchFieldState) {
  if (!state.currentIcon) return state.searchValue
  if (!state.variant) return iconURL(state.currentIcon)
  return iconURLVariant(state.currentIcon, state.variant)
}

function IconSearchEmptyPane({
  icon,
  title,
  description,
}: {
  icon: ReactNode
  title: string
  description: string
}) {
  return (
    <Empty>
      <EmptyHeader>
        <EmptyMedia variant="icon">{icon}</EmptyMedia>
        <EmptyTitle>{title}</EmptyTitle>
        <EmptyDescription>{description}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  )
}

export default function IconSearchField({ state: iconState, className }: IconSearchFieldProps) {
  const { t } = useI18n()
  const state = useMemoryStore<IconSearchFieldState>({
    searchValue: asSearchValue(iconState.value),
    currentIcon: null,
    variant: null,
  })

  return (
    <Command shouldFilter={false}>
      <RenderWithUpdate state={state}>
        {(value, setValue) => {
          const inputValue = getDisplayValue(value)
          return (
            <CommandInput
              inputGroupClassName="border-none!"
              placeholder={t('i18n_form.icon_search_placeholder')}
              value={inputValue}
              onValueChange={v => {
                setValue({
                  searchValue: v,
                  currentIcon: null,
                  variant: null,
                })
              }}
            />
          )
        }}
      </RenderWithUpdate>
      <CommandList
        className={cn(
          className,
          '**:[[cmdk-list-sizer]]:grid **:[[cmdk-list-sizer]]:grid-cols-[max-content_1fr] **:[[cmdk-list-sizer]]:items-center **:[[cmdk-list-sizer]]:gap-3 **:[[cmdk-list-sizer]]:px-3 **:[[cmdk-list-sizer]]:py-2'
        )}
      >
        <IconItems state={state} iconState={iconState} />
      </CommandList>
    </Command>
  )
}

function IconItems({
  state,
  iconState,
}: {
  state: MemoryStore<IconSearchFieldState>
  iconState: FormState<string>
}) {
  const { t } = useI18n()
  const currentIcon = state.currentIcon.use()
  const debouncedSearchValue = state.searchValue.useDebounce(300)
  useEffect(() => {
    // Only write a typed/pasted value back when it is already a real icon URL.
    // Search keywords like "immich" or "@selfhst/immich" must not replace a
    // selected or previously saved icon.
    if (currentIcon) return
    if (isIconURL(debouncedSearchValue)) {
      iconState.set(debouncedSearchValue)
    }
  }, [debouncedSearchValue, currentIcon, iconState])

  const {
    value: icons,
    error,
    loading,
  } = useAsync(
    async () => api.icons.icons({ keyword: debouncedSearchValue, limit: 5 }).then(res => res.data),
    [debouncedSearchValue]
  )

  return (
    <>
      <CommandEmpty className={loading || error || !icons?.length ? 'col-span-full' : ''}>
        {loading ? (
          <div className="flex items-center justify-center h-full">
            <LoadingRing />
          </div>
        ) : error ? (
          <IconSearchEmptyPane
            icon={<AlertCircle className="size-4" />}
            title={t('i18n_form.icons_load_error_title')}
            description={t('i18n_form.icons_load_error_description')}
          />
        ) : (
          <IconSearchEmptyPane
            icon={<ImageOff className="size-4" />}
            title={t('i18n_form.icons_empty_title')}
            description={t('i18n_form.icons_empty_description')}
          />
        )}
      </CommandEmpty>
      {icons?.map(icon => (
        <CommandItem
          key={`${icon.Source}:${icon.Ref}`}
          value={`${icon.Source} ${icon.Ref}`}
          className="contents items-center [&>svg:last-child]:hidden"
        >
          <span className="text-xs text-muted-foreground shrink-0 self-center">{icon.Source}</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                state.set({
                  searchValue: icon.Ref,
                  currentIcon: icon,
                  variant: null,
                })
                iconState.set(iconURL(icon))
              }}
              className="text-left"
            >
              {icon.Ref}
            </button>
            <IconVariantIconButton icon={icon} variant={null} state={state} iconState={iconState} />
            {icon.Light && (
              <IconVariantIconButton
                icon={icon}
                variant="light"
                state={state}
                iconState={iconState}
              />
            )}
            {icon.Dark && (
              <IconVariantIconButton
                icon={icon}
                variant="dark"
                state={state}
                iconState={iconState}
              />
            )}
          </div>
        </CommandItem>
      ))}
    </>
  )
}

function IconVariantIconButton({
  icon,
  variant,
  state,
  iconState,
}: {
  icon: IconMetaSearch
  variant: IconSearchFieldState['variant']
  state: MemoryStore<IconSearchFieldState>
  iconState: FormState<string>
}) {
  const url = useMemo(() => {
    if (!variant) return iconURL(icon)
    return iconURLVariant(icon, variant)
  }, [icon, variant])

  return (
    <button
      type="button"
      onClick={() => {
        state.set(prev => ({
          searchValue: prev.searchValue,
          currentIcon: icon,
          variant: variant,
        }))
        iconState.set(url)
      }}
    >
      <AppIcon size={28} url={url} />
    </button>
  )
}
