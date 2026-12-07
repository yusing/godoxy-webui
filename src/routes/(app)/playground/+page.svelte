<script lang="ts">
  import { replaceState } from '$app/navigation'
  import { page } from '$app/state'
  import { ChevronDown, Play, RotateCcw, Sparkles } from '@lucide/svelte'
  import { i18n } from '@/i18n/index.svelte'
  import type { PlaygroundResponse } from '@/lib/api'
  import { api, normalizeGoDoxyError } from '@/lib/api-client'
  import CodeMirrorEditor from '@/lib/components/common/CodeMirrorEditor.svelte'
  import KeyValueMapEditor from '@/lib/components/playground/KeyValueMapEditor.svelte'
  import {
    cloneMockRequest,
    cloneMockResponse,
    cookiesToRows,
    findPresetByIdOrName,
    multiMapToRows,
    PLAYGROUND_PRESETS,
    rowsToCookies,
    rowsToMultiMap,
    type PlaygroundPreset,
  } from '@/lib/components/playground/presets'
  import QuickReferenceCard from '@/lib/components/playground/QuickReferenceCard.svelte'
  import ResultsDisplay from '@/lib/components/playground/ResultsDisplay.svelte'
  import type { GoDoxyErrorInput } from '@/lib/components/shell/error-tree'
  import { createPref } from '@/lib/persisted.svelte'
  import {
    Button,
    DropdownMenu,
    DropdownMenuPrimitive,
    Input,
    Select,
    Tabs,
    TabsPrimitive,
  } from '@/lib/ui'
  import { cn } from '@/lib/utils'

  const HTTP_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'].map((m) => ({
    value: m,
    label: m,
  }))

  const draftPref = createPref('playground.draft')

  let activeTab = $state<'rules' | 'request' | 'response'>('rules')
  let rules = $state(draftPref.value.rules)
  let lang = $state<'block' | 'yaml'>(draftPref.value.lang)
  let mockRequest = $state(cloneMockRequest(draftPref.value.mockRequest))
  let mockResponse = $state(cloneMockResponse(draftPref.value.mockResponse))

  let running = $state(false)
  let result = $state<PlaygroundResponse | null>(null)
  let requestError = $state<GoDoxyErrorInput | null>(null)
  let appliedUrlPreset = $state<string | null>(null)
  let statusCodeInput = $state(String(draftPref.value.mockResponse.statusCode))

  $effect(() => {
    return () => {
      draftPref.destroy()
    }
  })

  $effect(() => {
    const presetParam = page.url.searchParams.get('preset')
    const langParam = page.url.searchParams.get('lang')

    if (langParam === 'block' || langParam === 'yaml') {
      lang = langParam
    }

    if (presetParam && presetParam !== appliedUrlPreset) {
      const found = findPresetByIdOrName(presetParam)
      if (found) {
        appliedUrlPreset = presetParam
        rules = found.rules
        mockRequest = cloneMockRequest(found.mockRequest)
        mockResponse = cloneMockResponse(found.mockResponse)
        statusCodeInput = String(mockResponse.statusCode)
        if (found.lang) lang = found.lang
      }
    }
  })

  $effect(() => {
    draftPref.value = {
      rules,
      lang,
      mockRequest: cloneMockRequest(mockRequest),
      mockResponse: cloneMockResponse(mockResponse),
    }
  })

  function syncUrlParams(updates: { preset?: string | null; lang?: 'block' | 'yaml' }) {
    if (typeof window === 'undefined') return
    const params = new URLSearchParams(page.url.search)
    if (updates.preset !== undefined) {
      if (updates.preset) {
        params.set('preset', updates.preset)
      } else {
        params.delete('preset')
      }
    }
    if (updates.lang !== undefined) {
      params.set('lang', updates.lang)
    }
    const query = params.toString()
    const target = query ? `${page.url.pathname}?${query}` : page.url.pathname
    // eslint-disable-next-line svelte/no-navigation-without-resolve
    replaceState(target, page.state)
  }

  function clearPresetParamOnEdit() {
    if (appliedUrlPreset !== null || page.url.searchParams.has('preset')) {
      appliedUrlPreset = null
      syncUrlParams({ preset: null })
    }
  }

  function applyPreset(preset: PlaygroundPreset) {
    appliedUrlPreset = preset.id
    rules = preset.rules
    mockRequest = cloneMockRequest(preset.mockRequest)
    mockResponse = cloneMockResponse(preset.mockResponse)
    statusCodeInput = String(mockResponse.statusCode)
    const nextLang = preset.lang ?? 'block'
    lang = nextLang
    result = null
    requestError = null
    syncUrlParams({ preset: preset.id, lang: nextLang })
  }

  function clearAll() {
    appliedUrlPreset = null
    rules = ''
    mockRequest = cloneMockRequest()
    mockResponse = cloneMockResponse()
    statusCodeInput = String(mockResponse.statusCode)
    result = null
    requestError = null
    syncUrlParams({ preset: null })
  }

  function setLang(next: 'block' | 'yaml') {
    lang = next
    clearPresetParamOnEdit()
    syncUrlParams({ lang: next })
  }

  function commitStatusCodeInput() {
    const parsed = Number(statusCodeInput.trim())
    const normalized =
      Number.isFinite(parsed) && parsed >= 100 && parsed <= 599 ? Math.trunc(parsed) : 200
    statusCodeInput = String(normalized)
    if (mockResponse.statusCode !== normalized) {
      mockResponse = { ...mockResponse, statusCode: normalized }
      clearPresetParamOnEdit()
    }
  }

  async function runPlayground() {
    if (running) return
    rightTab = 'results'
    commitStatusCodeInput()
    if (!rules.trim()) {
      result = null
      requestError = { message: i18n.t('playground.emptyRules') }
      return
    }
    running = true
    requestError = null
    try {
      const res = await api.route.playground({
        rules,
        mockRequest: cloneMockRequest(mockRequest),
        mockResponse: cloneMockResponse(mockResponse),
      })
      result = res.data
    } catch (err) {
      result = null
      requestError = { ...normalizeGoDoxyError(err, i18n.t('playground.runFailed')) }
    } finally {
      running = false
    }
  }

  function handlePlaygroundKeyDown(event: KeyboardEvent) {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      event.preventDefault()
      void runPlayground()
    }
  }

  $effect(() => {
    window.addEventListener('keydown', handlePlaygroundKeyDown)
    return () => {
      window.removeEventListener('keydown', handlePlaygroundKeyDown)
    }
  })

  let rightTab = $state<'results' | 'quickRef'>('results')

  const tabItems = $derived([
    { value: 'rules', label: i18n.t('playground.tabs.rules') },
    { value: 'request', label: i18n.t('playground.tabs.mockRequest') },
    { value: 'response', label: i18n.t('playground.tabs.mockResponse') },
  ])

  const rightTabItems = $derived([
    { value: 'results', label: i18n.t('playground.results.title') },
    { value: 'quickRef', label: i18n.t('playground.quickRef.title') },
  ])
</script>

<svelte:head>
  <title>{i18n.t('nav.playground')} · {i18n.t('app.title')}</title>
</svelte:head>

<div
  class="grid min-h-0 flex-1 grid-cols-1 xl:h-[calc(100dvh-3rem)] xl:grid-cols-2 xl:overflow-hidden"
>
  <!-- Left Column: Editor & Mock Request/Response -->
  <div class="flex min-h-0 flex-col border-b border-border xl:overflow-y-auto xl:border-r xl:border-b-0">
    <div class="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
      <h1 class="text-base font-semibold tracking-tight text-foreground">
        {i18n.t('playground.title')}
      </h1>

      <div class="flex flex-wrap items-center gap-1.5">
        <DropdownMenu align="end" class="w-72 max-h-96 overflow-y-auto">
          {#snippet trigger({ props })}
            <Button {...props} variant="outline" size="xs">
              <Sparkles class="h-3.5 w-3.5" />
              <span>{i18n.t('playground.presets')}</span>
              <ChevronDown class="h-3 w-3 opacity-60" />
            </Button>
          {/snippet}
          {#each PLAYGROUND_PRESETS as preset (preset.id)}
            <DropdownMenuPrimitive.Item
              onSelect={() => applyPreset(preset)}
              class="flex flex-col gap-0.5 rounded-md px-2.5 py-2 text-left text-xs outline-none cursor-pointer data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground"
            >
              <span class="font-medium text-foreground">{preset.name}</span>
              <span class="text-[11px] text-muted-foreground">{preset.description}</span>
            </DropdownMenuPrimitive.Item>
          {/each}
        </DropdownMenu>

        <Button variant="outline" size="xs" onclick={clearAll} disabled={running}>
          <RotateCcw class="h-3.5 w-3.5" />
          <span>{i18n.t('playground.clear')}</span>
        </Button>

        <Button variant="default" size="xs" onclick={() => void runPlayground()} disabled={running}>
          <Play class="h-3.5 w-3.5" />
          <span>{running ? i18n.t('playground.running') : i18n.t('playground.run')}</span>
          <kbd class="ml-1 hidden rounded bg-primary-foreground/15 px-1 font-mono text-[10px] sm:inline">
            ⌘↵
          </kbd>
        </Button>
      </div>
    </div>

    <div class="flex-1 p-4">
      <Tabs
        value={activeTab}
        onValueChange={(v) => {
          if (v === 'rules' || v === 'request' || v === 'response') activeTab = v
        }}
        items={tabItems}
        class="space-y-3"
      >
        <!-- Tab 1: Rules -->
        <TabsPrimitive.Content value="rules" class="space-y-3 outline-none">
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs text-muted-foreground">{i18n.t('playground.syntaxMode')}</span>
            <div
              role="group"
              aria-label={i18n.t('playground.syntaxMode')}
              class="inline-flex items-center gap-0.5 rounded-md border border-border bg-muted/60 p-0.5"
            >
              <button
                type="button"
                onclick={() => setLang('block')}
                aria-pressed={lang === 'block'}
                class={cn(
                  'rounded px-2 py-0.5 text-xs font-medium transition-colors cursor-pointer',
                  lang === 'block'
                    ? 'bg-card text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {i18n.t('playground.langBlock')}
              </button>
              <button
                type="button"
                onclick={() => setLang('yaml')}
                aria-pressed={lang === 'yaml'}
                class={cn(
                  'rounded px-2 py-0.5 text-xs font-medium transition-colors cursor-pointer',
                  lang === 'yaml'
                    ? 'bg-card text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {i18n.t('playground.langYaml')}
              </button>
            </div>
          </div>

          <CodeMirrorEditor
            bind:value={rules}
            language={lang === 'block' ? 'rules-block' : 'yaml-rules'}
            placeholder={i18n.t('playground.rulesPlaceholder')}
            minHeight="320px"
            maxHeight="60vh"
            onChange={() => clearPresetParamOnEdit()}
            onRun={() => void runPlayground()}
          />
        </TabsPrimitive.Content>

        <!-- Tab 2: Mock Request -->
        <TabsPrimitive.Content value="request" class="space-y-4 outline-none">
          <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div class="space-y-1">
              <span class="text-xs font-medium text-foreground">
                {i18n.t('playground.mockRequest.method')}
              </span>
              <Select
                value={mockRequest.method}
                onValueChange={(v) => {
                  mockRequest = { ...mockRequest, method: v }
                  clearPresetParamOnEdit()
                }}
                options={HTTP_METHODS}
                ariaLabel={i18n.t('playground.mockRequest.method')}
              />
            </div>

            <label class="space-y-1">
              <span class="text-xs font-medium text-foreground">
                {i18n.t('playground.mockRequest.path')}
              </span>
              <Input
                value={mockRequest.path}
                oninput={(e) => {
                  mockRequest = { ...mockRequest, path: e.currentTarget.value }
                  clearPresetParamOnEdit()
                }}
                placeholder="/api/v1/resource"
                class="font-mono text-xs"
              />
            </label>

            <label class="space-y-1">
              <span class="text-xs font-medium text-foreground">
                {i18n.t('playground.mockRequest.host')}
              </span>
              <Input
                value={mockRequest.host}
                oninput={(e) => {
                  mockRequest = { ...mockRequest, host: e.currentTarget.value }
                  clearPresetParamOnEdit()
                }}
                placeholder="localhost"
                class="font-mono text-xs"
              />
            </label>

            <label class="space-y-1">
              <span class="text-xs font-medium text-foreground">
                {i18n.t('playground.mockRequest.remoteIP')}
              </span>
              <Input
                value={mockRequest.remoteIP}
                oninput={(e) => {
                  mockRequest = { ...mockRequest, remoteIP: e.currentTarget.value }
                  clearPresetParamOnEdit()
                }}
                placeholder="127.0.0.1"
                class="font-mono text-xs"
              />
            </label>
          </div>

          <KeyValueMapEditor
            label={i18n.t('playground.mockRequest.headers')}
            rows={multiMapToRows(mockRequest.headers)}
            onChange={(rows) => {
              mockRequest = { ...mockRequest, headers: rowsToMultiMap(rows) }
              clearPresetParamOnEdit()
            }}
            keyPlaceholder="Header-Name"
            valuePlaceholder="value"
          />

          <KeyValueMapEditor
            label={i18n.t('playground.mockRequest.query')}
            rows={multiMapToRows(mockRequest.query)}
            onChange={(rows) => {
              mockRequest = { ...mockRequest, query: rowsToMultiMap(rows) }
              clearPresetParamOnEdit()
            }}
            keyPlaceholder="param"
            valuePlaceholder="value"
          />

          <KeyValueMapEditor
            label={i18n.t('playground.mockRequest.cookies')}
            rows={cookiesToRows(mockRequest.cookies)}
            onChange={(rows) => {
              mockRequest = { ...mockRequest, cookies: rowsToCookies(rows) }
              clearPresetParamOnEdit()
            }}
            keyPlaceholder="cookie_name"
            valuePlaceholder="value"
          />

          <div class="space-y-1.5">
            <span class="text-xs font-medium text-foreground">
              {i18n.t('playground.mockRequest.body')}
            </span>
            <CodeMirrorEditor
              value={mockRequest.body}
              onChange={(next) => {
                mockRequest = { ...mockRequest, body: next }
                clearPresetParamOnEdit()
              }}
              language="json"
              placeholder={i18n.t('playground.jsonBodyPlaceholder')}
              minHeight="120px"
              maxHeight="240px"
              onRun={() => void runPlayground()}
            />
          </div>
        </TabsPrimitive.Content>

        <!-- Tab 3: Mock Response -->
        <TabsPrimitive.Content value="response" class="space-y-4 outline-none">
          <label class="block max-w-44 space-y-1">
            <span class="text-xs font-medium text-foreground">
              {i18n.t('playground.mockResponse.statusCode')}
            </span>
            <Input
              type="number"
              min={100}
              max={599}
              bind:value={statusCodeInput}
              oninput={(e) => {
                statusCodeInput = e.currentTarget.value
                const parsed = Number(statusCodeInput.trim())
                if (Number.isFinite(parsed) && parsed >= 100 && parsed <= 599) {
                  mockResponse = { ...mockResponse, statusCode: Math.trunc(parsed) }
                  clearPresetParamOnEdit()
                }
              }}
              onblur={commitStatusCodeInput}
              class="font-mono text-xs tabular-nums"
            />
          </label>

          <KeyValueMapEditor
            label={i18n.t('playground.mockResponse.headers')}
            rows={multiMapToRows(mockResponse.headers)}
            onChange={(rows) => {
              mockResponse = { ...mockResponse, headers: rowsToMultiMap(rows) }
              clearPresetParamOnEdit()
            }}
            keyPlaceholder="Header-Name"
            valuePlaceholder="value"
          />

          <div class="space-y-1.5">
            <span class="text-xs font-medium text-foreground">
              {i18n.t('playground.mockResponse.body')}
            </span>
            <CodeMirrorEditor
              value={mockResponse.body}
              onChange={(next) => {
                mockResponse = { ...mockResponse, body: next }
                clearPresetParamOnEdit()
              }}
              language="json"
              placeholder={i18n.t('playground.jsonBodyPlaceholder')}
              minHeight="140px"
              maxHeight="260px"
              onRun={() => void runPlayground()}
            />
          </div>
        </TabsPrimitive.Content>
      </Tabs>
    </div>
  </div>

  <!-- Right Column: Results & Quick Reference -->
  <div class="min-h-0 p-4 xl:overflow-y-auto">
    <Tabs bind:value={rightTab} items={rightTabItems} class="space-y-3">
      <TabsPrimitive.Content value="results" class="outline-none">
        <ResultsDisplay {result} loading={running} {requestError} />
      </TabsPrimitive.Content>
      <TabsPrimitive.Content value="quickRef" class="outline-none">
        <QuickReferenceCard />
      </TabsPrimitive.Content>
    </Tabs>
  </div>
</div>
