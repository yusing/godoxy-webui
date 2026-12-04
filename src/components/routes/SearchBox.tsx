import { Search } from 'lucide-react'
import { useCallback, useEffect, useRef } from 'react'
import { useTranslation } from '@/i18n'
import { cn } from '@/lib/utils'
import { InputGroup, InputGroupAddon, InputGroupInput } from '../ui/input-group'

function isPrintableKey(key: string) {
  return key.length === 1
}

function isEditableElement(element: Element | null) {
  return (
    element instanceof HTMLInputElement ||
    element instanceof HTMLTextAreaElement ||
    element instanceof HTMLSelectElement ||
    (element instanceof HTMLElement && element.isContentEditable)
  )
}

type RoutesSearchBoxProps = {
  /** Root element class that wraps `.route-item` nodes; default matches the routes sidebar list. */
  itemListRootClass?: string
  className?: string
}

export default function RoutesSidebarSearchBox({
  itemListRootClass = 'sidebar-item-list',
  className,
}: RoutesSearchBoxProps) {
  const { t } = useTranslation()
  const ref = useRef<HTMLInputElement>(null)

  const applyFilter = useCallback(
    (searchQuery: string) => {
      const items = Array.from(
        document.querySelectorAll<HTMLElement>(`.${itemListRootClass} .route-item`)
      )
      // empty search query, show all items
      if (!searchQuery) {
        for (const item of items) {
          item.hidden = false
        }
        return
      }

      // filter items based on search query
      for (const item of items) {
        const displayName = item.querySelector('.route-display-name')?.textContent
        if (displayName?.toLowerCase().includes(searchQuery.toLowerCase())) {
          item.hidden = false
        } else {
          item.hidden = true
        }
      }
    },
    [itemListRootClass]
  )

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (!isPrintableKey(e.key)) return

      const input = ref.current
      if (!input) return

      const activeElement = document.activeElement
      if (activeElement && isEditableElement(activeElement) && !input.contains(activeElement)) {
        return
      }

      if (input.contains(activeElement)) return

      e.preventDefault()

      const nextValue = `${input.value}${e.key}`
      input.focus()
      input.value = nextValue
      input.setSelectionRange(nextValue.length, nextValue.length)
      applyFilter(nextValue)
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [applyFilter])

  return (
    <div className={cn('routes-sidebar-search-row px-1 py-1.5', className)}>
      <InputGroup>
        <InputGroupAddon align="inline-start">
          <Search className="text-muted-foreground" />
        </InputGroupAddon>
        <InputGroupInput
          className="w-full"
          placeholder={t('routes.sidebar.searchPlaceholder')}
          ref={ref}
          onChange={e => {
            if (!ref.current) return

            const searchQuery = e.target.value
            ref.current.value = searchQuery

            applyFilter(searchQuery)
          }}
        />
      </InputGroup>
    </div>
  )
}
