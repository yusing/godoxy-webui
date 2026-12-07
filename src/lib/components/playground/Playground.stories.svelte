<script module lang="ts">
  import { defineMeta } from '@storybook/sveltekit'
  import type { ComponentProps } from 'svelte'
  import { fn } from 'storybook/test'
  import type { PlaygroundResponse } from '@/lib/api'
  import KeyValueMapEditor from './KeyValueMapEditor.svelte'
  import QuickReferenceCard from './QuickReferenceCard.svelte'
  import ResultsDisplay from './ResultsDisplay.svelte'

  const { Story } = defineMeta({
    title: 'Playground/Rules Engine',
    tags: ['autodocs'],
  })

  type KeyValueArgs = ComponentProps<typeof KeyValueMapEditor>
  type ResultsArgs = ComponentProps<typeof ResultsDisplay>
  type QuickRefArgs = ComponentProps<typeof QuickReferenceCard>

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

  // Rules where one block fails validation; the response still comes back from the upstream.
  const invalidRuleResult: PlaygroundResponse = {
    executionError: null,
    upstreamCalled: true,
    matchedRules: ['add-cors'],
    parsedRules: [
      {
        name: 'add-cors',
        on: 'path glob(/api/*)',
        do: 'set resp_header Access-Control-Allow-Origin https://dash.example.com',
        validationError: null,
      },
      {
        name: 'rewrite-legacy',
        on: 'path_regex ^/v1/(.*)$',
        do: 'rewrite /v1/ /api/v1/',
        validationError: {
          subjects: ['rewrite-legacy', 'on'],
          err: 'unknown matcher "path_regex"',
        },
      },
    ],
    finalRequest: {
      method: 'GET',
      host: 'api.home.arpa',
      path: '/api/v1/stats',
      headers: { Accept: ['application/json'] },
      query: {},
      body: '',
    },
    finalResponse: {
      statusCode: 200,
      headers: {
        'Content-Type': ['application/json'],
        'Access-Control-Allow-Origin': ['https://dash.example.com'],
      },
      body: JSON.stringify({ uptime: '12d 4h', requests: 184_220 }),
    },
  }

  // Rule matched, then a command failed at runtime; the upstream returned 502.
  const executionErrorResult: PlaygroundResponse = {
    executionError: {
      subjects: ['proxy-backup', 'do'],
      err: 'route "backup-api" not found',
    },
    upstreamCalled: false,
    matchedRules: ['proxy-backup'],
    parsedRules: [
      {
        name: 'proxy-backup',
        on: 'header X-Use-Backup 1',
        do: 'route backup-api',
        validationError: null,
      },
    ],
    finalRequest: {
      method: 'POST',
      host: 'api.home.arpa',
      path: '/api/v1/upload',
      headers: { 'X-Use-Backup': ['1'], 'Content-Type': ['application/json'] },
      query: {},
      body: JSON.stringify({ file: 'photos-2025.tar', size: 734003200 }),
    },
    finalResponse: {
      statusCode: 502,
      headers: { 'Content-Type': ['text/plain; charset=utf-8'] },
      body: 'Bad Gateway',
    },
  }

  const noRulesResult: PlaygroundResponse = {
    executionError: null,
    upstreamCalled: true,
    matchedRules: [],
    parsedRules: [],
    finalRequest: {
      method: 'GET',
      host: 'grafana.home.arpa',
      path: '/',
      headers: {},
      query: {},
      body: '',
    },
    finalResponse: {
      statusCode: 200,
      headers: { 'Content-Type': ['text/html; charset=utf-8'] },
      body: '<!doctype html><title>Grafana</title>',
    },
  }

  const requestError = {
    err: 'rule syntax error on line 3',
    extras: [{ subject: 'on clause', err: 'unknown matcher "path_regex"' }],
  }

  const requestHeaderRows = [
    { key: 'Host', value: 'api.home.arpa' },
    { key: 'X-Forwarded-For', value: '203.0.113.42' },
    { key: 'Authorization', value: 'Bearer eyJhbGciOiJIUzI1NiJ9.demo' },
    { key: 'Accept', value: 'application/json' },
  ]
</script>

<!-- KeyValueMapEditor: header, query, and cookie editors in the mock request panel -->

{#snippet keyValue(args: KeyValueArgs)}
  <div class="max-w-xl">
    <KeyValueMapEditor {...args} />
  </div>
{/snippet}

<Story
  name="Key-Value Editor / Request Headers"
  args={{
    label: 'Request Headers',
    rows: requestHeaderRows,
    keyPlaceholder: 'Header-Name',
    valuePlaceholder: 'Header value',
    onChange: fn(),
  }}
  template={keyValue}
/>

<Story
  name="Key-Value Editor / Query Parameters"
  args={{
    label: 'Query Parameters',
    rows: [
      { key: 'active', value: 'true' },
      { key: 'limit', value: '50' },
    ],
    keyPlaceholder: 'name',
    valuePlaceholder: 'value',
    onChange: fn(),
  }}
  template={keyValue}
/>

<Story
  name="Key-Value Editor / Empty"
  args={{
    label: 'Cookies',
    rows: [],
    keyPlaceholder: 'cookie',
    valuePlaceholder: 'value',
    onChange: fn(),
  }}
  template={keyValue}
/>

<!-- ResultsDisplay: right-hand result panel after Run -->

{#snippet results(args: ResultsArgs)}
  <div class="max-w-3xl">
    <ResultsDisplay {...args} />
  </div>
{/snippet}

<Story name="Results / Not Run Yet" args={{ result: null }} template={results} />

<Story name="Results / Running" args={{ result: null, loading: true }} template={results} />

<Story name="Results / Request Failed" args={{ result: null, requestError }} template={results} />

<Story name="Results / Matched and Passed" args={{ result: matchedResult }} template={results} />

<Story name="Results / Blocked 403" args={{ result: blockedResult }} template={results} />

<Story name="Results / Invalid Rule" args={{ result: invalidRuleResult }} template={results} />

<Story
  name="Results / Execution Error 502"
  args={{ result: executionErrorResult }}
  template={results}
/>

<Story name="Results / No Rules Parsed" args={{ result: noRulesResult }} template={results} />

<!-- QuickReferenceCard: searchable rules cheatsheet -->

{#snippet quickRef(args: QuickRefArgs)}
  <div class="h-[520px] max-w-xl">
    <QuickReferenceCard {...args} />
  </div>
{/snippet}

<Story name="Quick Reference / All Entries" args={{ searchQuery: '' }} template={quickRef} />

<Story name="Quick Reference / Filtered" args={{ searchQuery: 'header' }} template={quickRef} />

<Story name="Quick Reference / No Matches" args={{ searchQuery: 'kubernetes' }} template={quickRef} />
