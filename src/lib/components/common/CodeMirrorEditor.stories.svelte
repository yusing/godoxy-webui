<script module lang="ts">
  import { defineMeta, type ArgTypes } from '@storybook/sveltekit'
  import CodeMirrorEditor from './CodeMirrorEditor.svelte'
  import { ConfigSchema } from '@/types/godoxy'

  const { Story } = defineMeta({
    title: 'Common/CodeMirrorEditor',
    component: CodeMirrorEditor,
    tags: ['autodocs'],
  })

  const editorArgTypes: ArgTypes = {
    language: { control: 'select', options: ['yaml', 'rules-block', 'yaml-rules', 'json'] },
    readonly: { control: 'boolean' },
    placeholder: { control: 'text' },
    minHeight: { control: 'text' },
    value: { control: 'text' },
  }

  const configYaml = [
    'autocert:',
    '  provider: cloudflare',
    '  email: ops@example.com',
    '  domains:',
    '    - "*.home.arpa"',
    '  options:',
    '    auth_token: ${CLOUDFLARE_DNS_API_TOKEN}',
    'entrypoint:',
    '  middlewares:',
    '    - use: cloudflare_real_ip',
    'providers:',
    '  include:',
    '    - routes.yml',
    '  docker:',
    '    local: $DOCKER_HOST',
    'match_domains:',
    '  - home.arpa',
  ].join('\n')

  // Each value violates config.schema.json, so the schema linter flags it.
  const invalidConfigYaml = [
    'autocert:',
    '  provider: letsencrypt-v9',
    '  email: 42',
    'entrypoint: enabled',
    'match_domains: home.arpa',
  ].join('\n')

  const rulesBlock = [
    '# Let the dashboard API through with CORS headers',
    'path glob(/api/*) {',
    '  set resp_header Access-Control-Allow-Origin "*"',
    '  pass',
    '}',
    '',
    '# Everything else needs a signed-in user',
    'default {',
    '  require_auth',
    '}',
  ].join('\n')

  const yamlRules = [
    '- name: block wp probes',
    '  on: path glob(/wp-*)',
    '  do: error 403 "Forbidden"',
    '- name: api',
    '  on: path glob(/api/*)',
    '  do: |',
    '    set resp_header Cache-Control no-store',
    '    pass',
  ].join('\n')

  const routeJson = JSON.stringify(
    {
      alias: 'grafana',
      scheme: 'http',
      host: '10.0.1.14',
      port: { listening: 0, proxy: 3000 },
      healthcheck: { interval: 5_000_000_000, timeout: 5_000_000_000, retries: 3 },
      purl: 'http://10.0.1.14:3000',
    },
    null,
    2
  )
</script>

<Story
  name="YAML Config With Schema"
  args={{ value: configYaml, language: 'yaml', readonly: false, minHeight: '320px' }}
  argTypes={editorArgTypes}
>
  {#snippet template(args)}
    <div class="max-w-3xl overflow-hidden rounded-lg border">
      <CodeMirrorEditor
        value={args.value}
        language={args.language}
        readonly={args.readonly}
        minHeight={args.minHeight}
        schema={ConfigSchema as Record<string, unknown>}
      />
    </div>
  {/snippet}
</Story>

<Story
  name="YAML Schema Errors"
  args={{ value: invalidConfigYaml, language: 'yaml', readonly: false, minHeight: '200px' }}
  argTypes={editorArgTypes}
>
  {#snippet template(args)}
    <div class="max-w-3xl overflow-hidden rounded-lg border">
      <CodeMirrorEditor
        value={args.value}
        language={args.language}
        readonly={args.readonly}
        minHeight={args.minHeight}
        schema={ConfigSchema as Record<string, unknown>}
      />
    </div>
  {/snippet}
</Story>

<Story
  name="Rules Block"
  args={{ value: rulesBlock, language: 'rules-block', readonly: false, minHeight: '240px' }}
  argTypes={editorArgTypes}
>
  {#snippet template(args)}
    <div class="max-w-3xl overflow-hidden rounded-lg border">
      <CodeMirrorEditor
        value={args.value}
        language={args.language}
        readonly={args.readonly}
        minHeight={args.minHeight}
      />
    </div>
  {/snippet}
</Story>

<Story
  name="YAML Rules"
  args={{ value: yamlRules, language: 'yaml-rules', readonly: false, minHeight: '220px' }}
  argTypes={editorArgTypes}
>
  {#snippet template(args)}
    <div class="max-w-3xl overflow-hidden rounded-lg border">
      <CodeMirrorEditor
        value={args.value}
        language={args.language}
        readonly={args.readonly}
        minHeight={args.minHeight}
      />
    </div>
  {/snippet}
</Story>

<Story
  name="JSON Read Only"
  args={{ value: routeJson, language: 'json', readonly: true, minHeight: '260px' }}
  argTypes={editorArgTypes}
>
  {#snippet template(args)}
    <div class="max-w-3xl overflow-hidden rounded-lg border">
      <CodeMirrorEditor
        value={args.value}
        language={args.language}
        readonly={args.readonly}
        minHeight={args.minHeight}
      />
    </div>
  {/snippet}
</Story>

<Story
  name="Empty With Placeholder"
  args={{
    value: '',
    language: 'rules-block',
    readonly: false,
    placeholder: 'path glob(/admin/*) { require_auth }',
    minHeight: '160px',
  }}
  argTypes={editorArgTypes}
>
  {#snippet template(args)}
    <div class="max-w-3xl overflow-hidden rounded-lg border">
      <CodeMirrorEditor
        value={args.value}
        language={args.language}
        readonly={args.readonly}
        placeholder={args.placeholder}
        minHeight={args.minHeight}
      />
    </div>
  {/snippet}
</Story>
