<script module lang="ts">
  import { defineMeta } from '@storybook/sveltekit'
  import type { PlaygroundResponse } from '@/lib/api'
  import KeyValueMapEditor from './KeyValueMapEditor.svelte'
  import type { KeyValueRow } from './presets'
  import QuickReferenceCard from './QuickReferenceCard.svelte'
  import ResultsDisplay from './ResultsDisplay.svelte'

  const { Story } = defineMeta({
    title: 'Playground/Rules Engine',
    tags: ['autodocs'],
  })
</script>

<script lang="ts">
  let headerRows = $state<KeyValueRow[]>([
    { key: 'Host', value: 'api.home.arpa' },
    { key: 'X-Forwarded-For', value: '203.0.113.42' },
    { key: 'Authorization', value: 'Bearer demo-token' },
  ])

  const matchedResult: PlaygroundResponse = {
    executionError: null,
    upstreamCalled: true,
    matchedRules: ['allow-api'],
    parsedRules: [
      {
        name: 'allow-api',
        on: 'path glob(/api/*)',
        do: 'set resp_header X-Proxy-By GoDoxy\npass',
        validationError: null,
      },
      {
        name: 'fallback-deny',
        on: 'default',
        do: 'error 403 "Forbidden"',
        validationError: null,
      },
    ],
    finalRequest: {
      method: 'GET',
      host: 'api.home.arpa',
      path: '/api/v1/routes',
      headers: {
        Accept: ['application/json'],
        'X-Forwarded-For': ['203.0.113.42'],
      },
      query: { active: ['true'] },
      body: '',
    },
    finalResponse: {
      statusCode: 200,
      headers: {
        'Content-Type': ['application/json'],
        'X-Proxy-By': ['GoDoxy'],
      },
      body: JSON.stringify({ status: 'ok', routes: 14, healthy: 13 }),
    },
  }

  const blockedResult: PlaygroundResponse = {
    executionError: null,
    upstreamCalled: false,
    matchedRules: ['block-admin'],
    parsedRules: [
      {
        name: 'block-admin',
        on: 'path glob(/admin/*)',
        do: 'error 403 "Access denied from external network"',
        validationError: null,
      },
    ],
    finalRequest: {
      method: 'POST',
      host: 'api.home.arpa',
      path: '/admin/reset',
      headers: {},
      query: {},
      body: '',
    },
    finalResponse: {
      statusCode: 403,
      headers: { 'Content-Type': ['text/plain; charset=utf-8'] },
      body: 'Access denied from external network',
    },
  }
</script>

<Story name="KeyValueMapEditor">
  <div class="max-w-xl">
    <KeyValueMapEditor
      label="Request Headers"
      rows={headerRows}
      keyPlaceholder="Header-Name"
      valuePlaceholder="Header value"
      onChange={(next) => (headerRows = next)}
    />
  </div>
</Story>

<Story name="ResultsDisplay — Matched & Passed">
  <div class="max-w-3xl">
    <ResultsDisplay result={matchedResult} />
  </div>
</Story>

<Story name="ResultsDisplay — Blocked 403">
  <div class="max-w-3xl">
    <ResultsDisplay result={blockedResult} />
  </div>
</Story>

<Story name="ResultsDisplay — Loading & Error">
  <div class="grid max-w-4xl gap-4 md:grid-cols-2">
    <ResultsDisplay result={null} loading={true} />
    <ResultsDisplay
      result={null}
      requestError={{
        err: 'rule syntax error on line 3',
        extras: [{ subject: 'on clause', err: 'unknown matcher "path_regex"' }],
      }}
    />
  </div>
</Story>

<Story name="QuickReferenceCard">
  <div class="h-[520px] max-w-xl">
    <QuickReferenceCard />
  </div>
</Story>
