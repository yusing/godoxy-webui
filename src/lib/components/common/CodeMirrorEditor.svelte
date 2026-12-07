<script lang="ts">
  import { Check, Copy } from '@lucide/svelte'
  import type { Compartment, Extension } from '@codemirror/state'
  import type { EditorView } from '@codemirror/view'
  import { i18n } from '@/i18n/index.svelte'
  import { themeController } from '@/lib/theme.svelte'
  import { toast } from '@/lib/ui'
  import { cn } from '@/lib/utils'

  export type CodeMirrorLanguage = 'rules-block' | 'yaml' | 'yaml-rules' | 'json'

  interface Props {
    value?: string
    language?: CodeMirrorLanguage
    schema?: Record<string, unknown>
    readonly?: boolean
    placeholder?: string
    minHeight?: string
    maxHeight?: string
    onChange?: (next: string) => void
    onRun?: () => void
    class?: string
  }

  let {
    value = $bindable(''),
    language = 'yaml',
    schema,
    readonly = false,
    placeholder = '',
    minHeight = '180px',
    maxHeight,
    onChange,
    onRun,
    class: className = '',
  }: Props = $props()

  let containerEl = $state<HTMLDivElement | null>(null)
  let view = $state<EditorView | null>(null)
  let copied = $state(false)
  let copiedTimer: ReturnType<typeof setTimeout> | null = null
  let langCompartment: Compartment | null = null

  async function copyContent() {
    if (!value) return
    try {
      await navigator.clipboard.writeText(value)
      copied = true
      if (copiedTimer) clearTimeout(copiedTimer)
      copiedTimer = setTimeout(() => {
        copied = false
      }, 1500)
      toast.success(i18n.t('common.copied'))
    } catch {
      // clipboard unavailable
    }
  }
  let themeCompartment: Compartment | null = null
  let readOnlyCompartment: Compartment | null = null
  let placeholderCompartment: Compartment | null = null
  let isApplyingExternal = false

  async function buildLanguageExtension(
    lang: CodeMirrorLanguage,
    activeSchema?: Record<string, unknown>,
    isReadOnly?: boolean
  ): Promise<Extension> {
    if (lang === 'rules-block') {
      const { rulesBlockExtensions } = await import('@/lib/codemirror/rules-block')
      return rulesBlockExtensions()
    }
    if (lang === 'yaml-rules') {
      const { yamlRulesExtensions } = await import('@/lib/codemirror/yaml-rules')
      return yamlRulesExtensions()
    }
    if (lang === 'json') {
      const { json } = await import('@codemirror/lang-json')
      if (activeSchema) {
        const { jsonSchema } = await import('codemirror-json-schema-refined')
        return [json(), jsonSchema(activeSchema as Parameters<typeof jsonSchema>[0])]
      }
      return json()
    }
    const { createYamlExtensions } = await import('@/lib/codemirror/yaml')
    return createYamlExtensions({ schema: activeSchema, readOnly: isReadOnly })
  }

  async function buildThemeExtension(isDark: boolean): Promise<Extension> {
    const [{ EditorView: View }, { HighlightStyle, syntaxHighlighting }, { tags }] = await Promise.all([
      import('@codemirror/view'),
      import('@codemirror/language'),
      import('@lezer/highlight'),
    ])
    const codeHighlightStyle = isDark
      ? HighlightStyle.define([
          { tag: [tags.keyword, tags.controlKeyword, tags.definitionKeyword, tags.moduleKeyword], color: '#d8b4fe', fontWeight: '600' },
          { tag: [tags.function(tags.variableName), tags.function(tags.propertyName), tags.standard(tags.name), tags.typeName], color: '#7dd3fc' },
          { tag: [tags.propertyName, tags.attributeName, tags.labelName], color: '#67e8f9' },
          { tag: [tags.string, tags.special(tags.string)], color: '#fcd34d' },
          { tag: [tags.number, tags.integer, tags.float, tags.bool, tags.atom], color: '#6ee7b7' },
          { tag: [tags.variableName, tags.special(tags.variableName)], color: '#f9a8d4' },
          { tag: [tags.operator, tags.punctuation, tags.bracket, tags.brace], color: '#cbd5e1' },
          { tag: [tags.comment, tags.lineComment, tags.blockComment], color: '#94a3b8', fontStyle: 'italic' },
          { tag: tags.invalid, color: '#fca5a5', textDecoration: 'underline wavy' },
        ])
      : HighlightStyle.define([
          { tag: [tags.keyword, tags.controlKeyword, tags.definitionKeyword, tags.moduleKeyword], color: '#7c3aed', fontWeight: '600' },
          { tag: [tags.function(tags.variableName), tags.function(tags.propertyName), tags.standard(tags.name), tags.typeName], color: '#0369a1' },
          { tag: [tags.propertyName, tags.attributeName, tags.labelName], color: '#0f766e' },
          { tag: [tags.string, tags.special(tags.string)], color: '#b45309' },
          { tag: [tags.number, tags.integer, tags.float, tags.bool, tags.atom], color: '#047857' },
          { tag: [tags.variableName, tags.special(tags.variableName)], color: '#be185d' },
          { tag: [tags.operator, tags.punctuation, tags.bracket, tags.brace], color: '#475569' },
          { tag: [tags.comment, tags.lineComment, tags.blockComment], color: '#64748b', fontStyle: 'italic' },
          { tag: tags.invalid, color: '#dc2626', textDecoration: 'underline wavy' },
        ])
    const editorTheme = View.theme(
      {
        '&': {
          backgroundColor: 'var(--card)',
          color: 'var(--foreground)',
          fontSize: '13px',
          fontFamily: '"Geist Mono Variable", ui-monospace, SFMono-Regular, monospace',
          minHeight,
          ...(maxHeight ? { maxHeight } : {}),
        },
        '.cm-scroller': {
          overflow: 'auto',
          fontFamily: 'inherit',
          lineHeight: '1.55',
          ...(maxHeight ? { maxHeight } : {}),
        },
        '.cm-content': {
          caretColor: 'var(--primary)',
          padding: '10px 0',
          minHeight,
        },
        '.cm-gutters': {
          backgroundColor: 'var(--muted)',
          color: 'var(--muted-foreground)',
          borderRight: '1px solid var(--border)',
          fontVariantNumeric: 'tabular-nums',
        },
        '.cm-activeLineGutter': {
          backgroundColor: 'var(--accent)',
          color: 'var(--foreground)',
        },
        '.cm-activeLine': {
          backgroundColor: 'color-mix(in oklch, var(--accent) 45%, transparent)',
        },
        '&.cm-focused': {
          outline: 'none',
        },
        '.cm-placeholder': {
          color: 'var(--muted-foreground)',
        },
        '.cm-selectionBackground, ::selection': {
          backgroundColor: 'color-mix(in oklch, var(--primary) 24%, transparent) !important',
        },
        '.cm-tooltip': {
          backgroundColor: 'var(--popover)',
          color: 'var(--popover-foreground)',
          border: '1px solid var(--border)',
          borderRadius: '0.375rem',
        },
        '.cm-tooltip-autocomplete > ul > li[aria-selected]': {
          backgroundColor: 'var(--accent)',
          color: 'var(--accent-foreground)',
        },
      },
      { dark: isDark }
    )

    return [editorTheme, syntaxHighlighting(codeHighlightStyle)]
  }

  // Mount EditorView once when container is ready
  $effect(() => {
    const el = containerEl
    if (!el) return

    let disposed = false
    let localView: EditorView | null = null

    void (async () => {
      const [
        { basicSetup },
        { indentWithTab },
        { Compartment: Comp, EditorState, Prec },
        { EditorView: View, keymap, placeholder: cmPlaceholder },
      ] =
        await Promise.all([
          import('codemirror'),
          import('@codemirror/commands'),
          import('@codemirror/state'),
          import('@codemirror/view'),
        ])
      if (disposed || !el) return

      const lc = new Comp()
      const tc = new Comp()
      const rc = new Comp()
      const pc = new Comp()
      langCompartment = lc
      themeCompartment = tc
      readOnlyCompartment = rc
      placeholderCompartment = pc

      const [langExt, themeExt] = await Promise.all([
        buildLanguageExtension(language, schema, readonly),
        buildThemeExtension(themeController.resolvedTheme === 'dark'),
      ])
      if (disposed || !el) return

      const runKeymap = Prec.highest(
        keymap.of([
          {
            key: 'Mod-Enter',
            run: () => {
              if (onRun) {
                onRun()
                return true
              }
              return false
            },
          },
        ])
      )

      const state = EditorState.create({
        doc: value,
        extensions: [
          basicSetup,
          runKeymap,
          keymap.of([indentWithTab]),
          lc.of(langExt),
          tc.of(themeExt),
          rc.of([EditorState.readOnly.of(readonly), View.editable.of(!readonly)]),
          pc.of(placeholder ? cmPlaceholder(placeholder) : []),
          View.updateListener.of((update) => {
            if (update.docChanged && !isApplyingExternal) {
              const next = update.state.doc.toString()
              value = next
              onChange?.(next)
            }
          }),
        ],
      })

      el.innerHTML = ''
      localView = new View({ state, parent: el })
      view = localView
    })()

    return () => {
      disposed = true
      localView?.destroy()
      if (view === localView) {
        view = null
      }
      langCompartment = null
      themeCompartment = null
      readOnlyCompartment = null
      placeholderCompartment = null
    }
  })

  // Sync external value changes into CodeMirror without disturbing active editing
  $effect(() => {
    const currentView = view
    const nextDoc = value
    if (!currentView) return
    const existing = currentView.state.doc.toString()
    if (existing === nextDoc) return
    isApplyingExternal = true
    try {
      currentView.dispatch({
        changes: { from: 0, to: existing.length, insert: nextDoc },
      })
    } finally {
      isApplyingExternal = false
    }
  })

  // Reconfigure language & schema reactively
  $effect(() => {
    const currentView = view
    const lc = langCompartment
    const currentLang = language
    const currentSchema = schema
    const currentReadOnly = readonly
    if (!currentView || !lc) return
    let cancelled = false
    void buildLanguageExtension(currentLang, currentSchema, currentReadOnly).then((ext) => {
      if (cancelled || view !== currentView) return
      currentView.dispatch({ effects: lc.reconfigure(ext) })
    })
    return () => {
      cancelled = true
    }
  })

  // Reconfigure dark/light theme reactively
  $effect(() => {
    const currentView = view
    const tc = themeCompartment
    const isDark = themeController.resolvedTheme === 'dark'
    if (!currentView || !tc) return
    let cancelled = false
    void buildThemeExtension(isDark).then((ext) => {
      if (cancelled || view !== currentView) return
      currentView.dispatch({ effects: tc.reconfigure(ext) })
    })
    return () => {
      cancelled = true
    }
  })

  // Reconfigure readonly reactively
  $effect(() => {
    const currentView = view
    const rc = readOnlyCompartment
    const isReadOnly = readonly
    if (!currentView || !rc) return
    let cancelled = false
    void Promise.all([import('@codemirror/state'), import('@codemirror/view')]).then(
      ([{ EditorState }, { EditorView: View }]) => {
        if (cancelled || view !== currentView) return
        currentView.dispatch({
          effects: rc.reconfigure([
            EditorState.readOnly.of(isReadOnly),
            View.editable.of(!isReadOnly),
          ]),
        })
      }
    )
    return () => {
      cancelled = true
    }
  })

  // Reconfigure placeholder reactively
  $effect(() => {
    const currentView = view
    const pc = placeholderCompartment
    const currentPlaceholder = placeholder
    if (!currentView || !pc) return
    let cancelled = false
    void import('@codemirror/view').then(({ placeholder: cmPlaceholder }) => {
      if (cancelled || view !== currentView) return
      currentView.dispatch({
        effects: pc.reconfigure(currentPlaceholder ? cmPlaceholder(currentPlaceholder) : []),
      })
    })
    return () => {
      cancelled = true
    }
  })
</script>

<div
  class={cn(
    'relative w-full overflow-hidden rounded-md border border-input bg-card focus-within:ring-2 focus-within:ring-ring/40',
    className
  )}
>
  {#if readonly && value}
    <button
      type="button"
      onclick={() => void copyContent()}
      aria-label={i18n.t('common.copy')}
      title={i18n.t('common.copy')}
      class="absolute top-2 right-2 z-10 inline-flex h-7 w-7 items-center justify-center rounded-md border border-border bg-card/85 text-muted-foreground backdrop-blur-xs transition-colors hover:bg-accent hover:text-foreground cursor-pointer"
    >
      {#if copied}
        <Check class="h-3.5 w-3.5 text-tone-running" />
      {:else}
        <Copy class="h-3.5 w-3.5" />
      {/if}
    </button>
  {/if}
  <div bind:this={containerEl} class="h-full w-full"></div>
</div>
