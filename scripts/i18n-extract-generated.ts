import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  type GeneratedCheatsheetInput,
  buildManifest,
  extractCheatsheetEntries,
  extractSchemaEntries,
  sortRecordKeys,
} from '../src/i18n/generated'

const ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const SCHEMA_DIR = resolve(ROOT_DIR, 'src/types/godoxy')
const CHEATSHEET_PATH = resolve(ROOT_DIR, 'src/generated/rules-cheatsheet.json')
const LOCALES_DIR = resolve(ROOT_DIR, 'src/i18n/locales')

const SCHEMA_FILES = [
  { name: 'acl', file: 'acl.schema.json' },
  { name: 'autocert', file: 'autocert.schema.json' },
  { name: 'config', file: 'config.schema.json' },
  { name: 'docker_routes', file: 'docker_routes.schema.json' },
  { name: 'maxmind', file: 'maxmind.schema.json' },
  { name: 'middleware_compose', file: 'middleware_compose.schema.json' },
  { name: 'routes', file: 'routes.schema.json' },
] as const

const TARGET_LOCALES = ['zh-CN', 'zh-TW'] as const

function readJsonOrEmpty<T>(filePath: string, fallback: T): T {
  if (!existsSync(filePath)) return fallback
  return JSON.parse(readFileSync(filePath, 'utf8')) as T
}

function formatJson(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`
}

function collectSources(): {
  schema: Record<string, string>
  cheatsheet: Record<string, string>
} {
  const schemaEntries: Record<string, string> = {}
  for (const { name, file } of SCHEMA_FILES) {
    const raw = JSON.parse(readFileSync(resolve(SCHEMA_DIR, file), 'utf8')) as unknown
    Object.assign(schemaEntries, extractSchemaEntries(raw, name))
  }

  const cheatsheetRaw = JSON.parse(
    readFileSync(CHEATSHEET_PATH, 'utf8')
  ) as GeneratedCheatsheetInput
  const cheatsheetEntries = extractCheatsheetEntries(cheatsheetRaw)

  return {
    schema: sortRecordKeys(schemaEntries),
    cheatsheet: sortRecordKeys(cheatsheetEntries),
  }
}

function syncLocaleEntries(
  source: Record<string, string>,
  existing: Record<string, string>
): Record<string, string> {
  const next: Record<string, string> = {}
  for (const key of Object.keys(source).toSorted()) {
    next[key] = Object.hasOwn(existing, key) ? existing[key]! : source[key]!
  }
  return next
}

function main(): void {
  const checkOnly = process.argv.includes('--check')
  const sources = collectSources()
  const manifest = buildManifest(sources)

  const expectedFiles: Record<string, string> = {
    'schema.en.json': formatJson(sources.schema),
    'cheatsheet.en.json': formatJson(sources.cheatsheet),
    'generated-manifest.json': formatJson(manifest),
  }

  if (checkOnly) {
    const outOfDate: string[] = []
    for (const [filename, expected] of Object.entries(expectedFiles)) {
      const fullPath = resolve(LOCALES_DIR, filename)
      const actual = existsSync(fullPath) ? readFileSync(fullPath, 'utf8') : null
      if (actual !== expected) {
        outOfDate.push(filename)
      }
    }
    if (outOfDate.length > 0) {
      console.error(
        `Generated i18n files are out of date: ${outOfDate.join(', ')}. Run "bun run i18n:extract".`
      )
      process.exit(1)
    }
    console.log('i18n:check passed (generated schema, cheatsheet, and manifest are up to date).')
    return
  }

  mkdirSync(LOCALES_DIR, { recursive: true })
  for (const [filename, content] of Object.entries(expectedFiles)) {
    writeFileSync(resolve(LOCALES_DIR, filename), content, 'utf8')
  }

  for (const locale of TARGET_LOCALES) {
    for (const ns of ['schema', 'cheatsheet'] as const) {
      const targetPath = resolve(LOCALES_DIR, `${ns}.${locale}.json`)
      const existing = readJsonOrEmpty<Record<string, string>>(targetPath, {})
      const synced = syncLocaleEntries(sources[ns], existing)
      writeFileSync(targetPath, formatJson(synced), 'utf8')
    }
  }

  console.log(
    `Extracted ${Object.keys(sources.schema).length} schema keys and ${Object.keys(sources.cheatsheet).length} cheatsheet keys.`
  )
}

main()
