<script module lang="ts">
  import { defineMeta } from '@storybook/sveltekit'
  import CodeMirrorEditor from './CodeMirrorEditor.svelte'

  const { Story } = defineMeta({
    title: 'Common/CodeMirrorEditor',
    component: CodeMirrorEditor,
    tags: ['autodocs'],
    argTypes: {
      language: {
        control: 'select',
        options: ['yaml', 'rules-block', 'yaml-rules', 'json'],
      },
      readonly: { control: 'boolean' },
      minHeight: { control: 'text' },
    },
  })
</script>

<script lang="ts">
  let yamlDoc = $state(
    [
      'autocert:',
      '  email: admin@example.com',
      '  domains:',
      '    - "*.example.com"',
      '  provider: cloudflare',
      'entrypoint:',
      '  middlewares:',
      '    - use: cloudflare_real_ip',
      'match_domains:',
      '  - example.com',
    ].join('\n')
  )

  let rulesDoc = $state(
    [
      '# Route API requests with CORS headers',
      'on path glob(/api/*)',
      '  do set resp_header Access-Control-Allow-Origin "*"',
      '  do pass',
      '',
      'on default',
      '  do error 403 "Forbidden"',
    ].join('\n')
  )

  let jsonDoc = $state(
    JSON.stringify(
      {
        alias: 'grafana',
        scheme: 'http',
        host: '10.0.1.14',
        port: 3000,
        healthcheck: { interval: '5s', timeout: '3s', path: '/api/health' },
      },
      null,
      2
    )
  )
</script>

<Story name="YAML Config" asChild>
  <div class="max-w-2xl overflow-hidden rounded-lg border">
    <CodeMirrorEditor bind:value={yamlDoc} language="yaml" minHeight="220px" />
  </div>
</Story>

<Story name="GoDoxy Rules Block" asChild>
  <div class="max-w-2xl overflow-hidden rounded-lg border">
    <CodeMirrorEditor bind:value={rulesDoc} language="rules-block" minHeight="200px" />
  </div>
</Story>

<Story name="JSON Read-Only" asChild>
  <div class="max-w-2xl overflow-hidden rounded-lg border">
    <CodeMirrorEditor value={jsonDoc} language="json" readonly minHeight="200px" />
  </div>
</Story>
