<script lang="ts">
  import { stringify as stringifyYAML } from 'yaml'
  import type { GoDoxyErrorInput } from '@/lib/components/shell/error-tree'
  import { wsManager, type WSSubscription } from '@/lib/ws-manager.svelte'
  import type { JSONSchema } from '@/types/schema'
  import RouteEditFormDialogView, { type RouteValidateState } from './RouteEditFormDialogView.svelte'

  interface Props {
    open?: boolean
    initialAlias: string
    initialRoute: Record<string, unknown>
    existingAliases?: string[]
    middlewareItemSchema?: JSONSchema | null
    onSave: (alias: string, route: Record<string, unknown>) => void
  }

  let {
    open = $bindable(false),
    initialAlias,
    initialRoute,
    existingAliases = [],
    middlewareItemSchema,
    onSave,
  }: Props = $props()

  let draftAlias = $state('')
  let draftRoute = $state<Record<string, unknown>>({})
  let mobileView = $state<'form' | 'preview'>('form')
  let validateState = $state<RouteValidateState>('idle')
  let validateError = $state<GoDoxyErrorInput>(null)
  let wsSub = $state<WSSubscription | null>(null)

  const trimmedAlias = $derived(draftAlias.trim())
  const isDuplicateAlias = $derived(
    trimmedAlias.length > 0 && existingAliases.includes(trimmedAlias)
  )

  $effect(() => {
    if (open) {
      draftAlias = initialAlias
      draftRoute = structuredClone($state.snapshot(initialRoute))
      mobileView = 'form'
      validateState = 'idle'
      validateError = null
    }
  })

  const fullValidationYaml = $derived.by(() => {
    const payload: Record<string, unknown> = { ...draftRoute }
    const trimmed = draftAlias.trim()
    if (trimmed) {
      payload.alias = trimmed
    }
    try {
      return stringifyYAML(payload)
    } catch {
      return ''
    }
  })

  // Connect WS /route/validate ONLY while dialog is open
  $effect(() => {
    if (!open) {
      wsSub = null
      return
    }

    const sub = wsManager.subscribe<unknown>({
      endpoint: '/route/validate',
      format: 'json',
      deduplicate: false,
      onOpen() {
        if (fullValidationYaml) {
          sub.send(fullValidationYaml)
        }
      },
      onMessage(payload) {
        if (typeof payload === 'object' && payload !== null) {
          const obj = payload as Record<string, unknown>
          if ('error' in obj && obj.error) {
            validateState = 'error'
            validateError = obj.error as GoDoxyErrorInput
            return
          }
          if (obj.message === 'route validated') {
            validateState = 'valid'
            validateError = null
            return
          }
        }
        validateState = 'valid'
        validateError = null
      },
    })
    wsSub = sub

    return () => {
      sub.unsubscribe()
      if (wsSub === sub) wsSub = null
    }
  })

  // Debounced send to WS /route/validate whenever YAML changes
  $effect(() => {
    if (!open || !wsSub) return
    const payload = fullValidationYaml
    const sub = wsSub
    const timer = setTimeout(() => {
      if (payload) {
        sub.send(payload)
      }
    }, 200)
    return () => clearTimeout(timer)
  })

  function handleSave() {
    if (!trimmedAlias || isDuplicateAlias) return
    onSave(trimmedAlias, draftRoute)
    open = false
  }
</script>

<RouteEditFormDialogView
  bind:open
  bind:mobileView
  {initialAlias}
  alias={draftAlias}
  route={draftRoute}
  {existingAliases}
  {validateState}
  {validateError}
  {middlewareItemSchema}
  onAliasChange={(next) => {
    draftAlias = next
  }}
  onRouteChange={(next) => {
    draftRoute = next
  }}
  onApply={handleSave}
/>
