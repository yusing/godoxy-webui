<script lang="ts">
  import { CheckCircle2, PlayCircle, XCircle } from '@lucide/svelte'
  import type { HighlighterCore } from 'shiki/core'
  import { i18n } from '@/i18n/index.svelte'
  import type { PlaygroundResponse } from '@/lib/api'
  import type { GoDoxyErrorInput } from '@/lib/components/shell/error-tree'
  import GoDoxyErrorAlert from '@/lib/components/shell/GoDoxyErrorAlert.svelte'
  import { themeController } from '@/lib/theme.svelte'
  import { Badge, Card, Skeleton, type BadgeVariant } from '@/lib/ui'

  interface Props {
    result: PlaygroundResponse | null
    loading?: boolean
    requestError?: GoDoxyErrorInput | null
  }

  let { result, loading = false, requestError = null }: Props = $props()

  let highlighter = $state<HighlighterCore | null>(null)

  $effect(() => {
    if (!result || result.parsedRules.length === 0 || highlighter) return
    let cancelled = false
    void import('@/lib/codemirror/rules-block-shiki')
      .then(({ createRulesShikiHighlighter }) => createRulesShikiHighlighter())
      .then((hl) => {
        if (!cancelled) highlighter = hl
      })
      .catch(() => {
        // Fallback to plain monospace code
      })
    return () => {
      cancelled = true
    }
  })

  const matchedSet = $derived(new Set(result?.matchedRules ?? []))
  const shikiTheme = $derived(
    themeController.resolvedTheme === 'dark' ? 'github-dark' : 'github-light'
  )

  function highlightRuleSnippet(code: string): string | null {
    if (!highlighter || !code.trim()) return null
    try {
      return highlighter.codeToHtml(code, {
        lang: 'godoxy-rules',
        theme: shikiTheme,
      })
    } catch {
      return null
    }
  }

  function statusVariant(code: number): BadgeVariant {
    if (code >= 500) return 'destructive'
    if (code >= 400) return 'warning'
    if (code >= 300) return 'info'
    if (code >= 200) return 'success'
    return 'muted'
  }

  function formatBody(body: string): string {
    if (!body) return ''
    try {
      return JSON.stringify(JSON.parse(body), null, 2)
    } catch {
      return body
    }
  }

  function headerEntries(headers: Record<string, string[]> | undefined): [string, string][] {
    if (!headers) return []
    return Object.entries(headers)
      .filter(([key]) => Object.hasOwn(headers, key))
      .map(([key, vals]) => [key, Array.isArray(vals) ? vals.join(', ') : String(vals)])
  }
</script>

<Card contentClass="space-y-4 p-4">
  {#snippet header()}
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h2 class="text-sm font-semibold text-foreground">{i18n.t('playground.results.title')}</h2>
      {#if result}
        <div class="flex flex-wrap items-center gap-1.5 tabular-nums">
          <Badge variant={result.upstreamCalled ? 'success' : 'warning'}>
            {result.upstreamCalled
              ? i18n.t('playground.results.upstreamCalled')
              : i18n.t('playground.results.upstreamNotCalled')}
          </Badge>
          {#if result.finalResponse?.statusCode}
            <Badge variant={statusVariant(result.finalResponse.statusCode)} class="font-mono">
              HTTP {result.finalResponse.statusCode}
            </Badge>
          {/if}
        </div>
      {/if}
    </div>
  {/snippet}

  {#if requestError}
    <GoDoxyErrorAlert error={requestError} />
  {/if}

  {#if loading}
    <div class="space-y-3">
      <Skeleton class="h-10 w-full" />
      <Skeleton class="h-28 w-full" />
      <Skeleton class="h-28 w-full" />
    </div>
  {:else if !result}
    <div
      class="flex flex-col items-center justify-center gap-2 rounded-md border border-dashed border-border py-10 text-center text-muted-foreground"
    >
      <PlayCircle class="h-7 w-7 opacity-40" />
      <p class="text-xs font-medium text-foreground">{i18n.t('playground.results.emptyTitle')}</p>
      <p class="max-w-xs text-xs">{i18n.t('playground.results.emptyHint')}</p>
    </div>
  {:else}
    {#if result.executionError}
      <GoDoxyErrorAlert
        error={result.executionError as GoDoxyErrorInput}
        title={i18n.t('playground.results.executionError')}
      />
    {/if}

    <!-- Parsed Rules Table -->
    <div class="space-y-2">
      <div class="flex items-center justify-between">
        <h3 class="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {i18n.t('playground.results.parsedRules')}
        </h3>
        <span class="text-xs text-muted-foreground tabular-nums">
          {i18n.t('playground.results.matchedCount', {
            matched: result.matchedRules?.length ?? 0,
            total: result.parsedRules?.length ?? 0,
          })}
        </span>
      </div>

      {#if !result.parsedRules || result.parsedRules.length === 0}
        <p class="rounded-md border border-dashed border-border px-3 py-2 text-xs text-muted-foreground">
          {i18n.t('playground.results.noParsedRules')}
        </p>
      {:else}
        <div class="overflow-x-auto rounded-md border border-border">
          <table class="w-full border-collapse text-left text-xs">
            <thead class="border-b border-border bg-muted/50 text-[11px] text-muted-foreground">
              <tr>
                <th class="w-10 px-2.5 py-2 font-medium">{i18n.t('playground.results.valid')}</th>
                <th class="px-2.5 py-2 font-medium">{i18n.t('playground.results.ruleName')}</th>
                <th class="px-2.5 py-2 font-medium">on</th>
                <th class="px-2.5 py-2 font-medium">do</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-border">
              {#each result.parsedRules as rule, idx (idx)}
                {@const isValid = !rule.validationError}
                {@const isMatched = Boolean(rule.name && matchedSet.has(rule.name))}
                {@const onHtml = highlightRuleSnippet(rule.on || '')}
                {@const doHtml = highlightRuleSnippet(rule.do || '')}
                <tr class={isMatched ? 'bg-success/5' : ''}>
                  <td class="px-2.5 py-2 align-top">
                    {#if isValid}
                      <CheckCircle2
                        class="h-4 w-4 text-success"
                        aria-label={i18n.t('playground.results.valid')}
                      />
                    {:else}
                      <XCircle
                        class="h-4 w-4 text-destructive"
                        aria-label={i18n.t('playground.results.invalid')}
                      />
                    {/if}
                  </td>
                  <td class="px-2.5 py-2 align-top">
                    <div class="flex flex-wrap items-center gap-1.5">
                      <span class="font-mono font-medium text-foreground">
                        {rule.name || `#${idx + 1}`}
                      </span>
                      {#if isMatched}
                        <Badge variant="success" class="text-[10px]">
                          {i18n.t('playground.results.matched')}
                        </Badge>
                      {/if}
                    </div>
                  </td>
                  <td class="px-2.5 py-2 align-top">
                    {#if onHtml}
                      <!-- eslint-disable-next-line svelte/no-at-html-tags -->
                      <div class="shiki-inline font-mono text-[11px]">{@html onHtml}</div>
                    {:else}
                      <code class="font-mono text-[11px] text-foreground">{rule.on || 'default'}</code>
                    {/if}
                  </td>
                  <td class="px-2.5 py-2 align-top">
                    {#if doHtml}
                      <!-- eslint-disable-next-line svelte/no-at-html-tags -->
                      <div class="shiki-inline font-mono text-[11px]">{@html doHtml}</div>
                    {:else}
                      <code class="whitespace-pre-wrap font-mono text-[11px] text-foreground">
                        {rule.do || '—'}
                      </code>
                    {/if}
                  </td>
                </tr>
                {#if rule.validationError}
                  <tr>
                    <td colspan="4" class="bg-destructive/5 px-2.5 py-2">
                      <GoDoxyErrorAlert error={rule.validationError as GoDoxyErrorInput} />
                    </td>
                  </tr>
                {/if}
              {/each}
            </tbody>
          </table>
        </div>
      {/if}
    </div>

    <!-- Final Request & Final Response -->
    <div class="grid grid-cols-1 gap-3 lg:grid-cols-2">
      {#if result.finalRequest}
        {@const reqHeaders = headerEntries(result.finalRequest.headers)}
        {@const reqQuery = headerEntries(result.finalRequest.query)}
        <div class="space-y-2 rounded-md border border-border bg-muted/20 p-3">
          <div class="flex items-center justify-between gap-2">
            <h3 class="text-xs font-semibold text-foreground">
              {i18n.t('playground.results.finalRequest')}
            </h3>
            <Badge variant="outline" class="font-mono text-[10px]">
              {result.finalRequest.method}
            </Badge>
          </div>
          <div class="rounded bg-card px-2 py-1.5 font-mono text-[11px] text-foreground break-all">
            {result.finalRequest.host}{result.finalRequest.path}
          </div>
          {#if reqQuery.length > 0}
            <div class="space-y-1">
              <span class="text-[11px] font-medium text-muted-foreground">
                {i18n.t('playground.mockRequest.query')}
              </span>
              <dl class="space-y-0.5 font-mono text-[11px]">
                {#each reqQuery as [k, v] (k)}
                  <div class="flex gap-1.5">
                    <dt class="shrink-0 font-semibold text-muted-foreground">{k}:</dt>
                    <dd class="min-w-0 break-all text-foreground">{v}</dd>
                  </div>
                {/each}
              </dl>
            </div>
          {/if}
          {#if reqHeaders.length > 0}
            <div class="space-y-1">
              <span class="text-[11px] font-medium text-muted-foreground">
                {i18n.t('playground.mockRequest.headers')}
              </span>
              <dl class="space-y-0.5 font-mono text-[11px]">
                {#each reqHeaders as [k, v] (k)}
                  <div class="flex gap-1.5">
                    <dt class="shrink-0 font-semibold text-muted-foreground">{k}:</dt>
                    <dd class="min-w-0 break-all text-foreground">{v}</dd>
                  </div>
                {/each}
              </dl>
            </div>
          {/if}
          {#if result.finalRequest.body}
            <div class="space-y-1">
              <span class="text-[11px] font-medium text-muted-foreground">
                {i18n.t('playground.mockRequest.body')}
              </span>
              <pre
                class="max-h-36 overflow-auto rounded border border-border bg-card p-2 font-mono text-[11px] text-foreground"
              >{formatBody(result.finalRequest.body)}</pre>
            </div>
          {/if}
        </div>
      {/if}

      {#if result.finalResponse}
        {@const resHeaders = headerEntries(result.finalResponse.headers)}
        <div class="space-y-2 rounded-md border border-border bg-muted/20 p-3">
          <div class="flex items-center justify-between gap-2">
            <h3 class="text-xs font-semibold text-foreground">
              {i18n.t('playground.results.finalResponse')}
            </h3>
            <Badge
              variant={statusVariant(result.finalResponse.statusCode)}
              class="font-mono text-[10px] tabular-nums"
            >
              {result.finalResponse.statusCode}
            </Badge>
          </div>
          {#if resHeaders.length > 0}
            <div class="space-y-1">
              <span class="text-[11px] font-medium text-muted-foreground">
                {i18n.t('playground.mockResponse.headers')}
              </span>
              <dl class="space-y-0.5 font-mono text-[11px]">
                {#each resHeaders as [k, v] (k)}
                  <div class="flex gap-1.5">
                    <dt class="shrink-0 font-semibold text-muted-foreground">{k}:</dt>
                    <dd class="min-w-0 break-all text-foreground">{v}</dd>
                  </div>
                {/each}
              </dl>
            </div>
          {/if}
          {#if result.finalResponse.body}
            <div class="space-y-1">
              <span class="text-[11px] font-medium text-muted-foreground">
                {i18n.t('playground.mockResponse.body')}
              </span>
              <pre
                class="max-h-36 overflow-auto rounded border border-border bg-card p-2 font-mono text-[11px] text-foreground"
              >{formatBody(result.finalResponse.body)}</pre>
            </div>
          {/if}
        </div>
      {/if}
    </div>
  {/if}
</Card>

<style>
  .shiki-inline :global(pre) {
    margin: 0;
    padding: 0.25rem 0.375rem;
    border-radius: 0.25rem;
    background: transparent !important;
    white-space: pre-wrap;
    word-break: break-word;
  }
</style>
