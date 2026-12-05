import { basename, join } from 'node:path'
import { dereference } from '@apidevtools/json-schema-ref-parser'
import {
  annotateSchemaI18n,
  buildHashMap,
  type CheatsheetDocument,
  extractCheatsheetEntries,
  extractSchemaEntries,
  type GeneratedManifest,
} from '../src/i18n/generated'
import {
  checkGeneratedCatalogGuard,
  checkUiCatalogGuard,
  flattenCatalog,
  formatGuardViolations,
  type GuardViolation,
  type LocaleCatalog,
} from '../src/i18n/guard'

const rootDir = join(import.meta.dir, '..')
const targetLocales = ['zh-CN', 'zh-TW'] as const
const allowStale = process.env.I18N_ALLOW_STALE === '1'

function gitOutput(args: string[]): { ok: boolean; stdout: string } {
  const res = Bun.spawnSync(['git', ...args], { cwd: rootDir })
  return {
    ok: res.exitCode === 0,
    stdout: res.stdout.toString('utf8'),
  }
}

function readGitJson<T>(spec: string, fallback: T): T {
  const res = gitOutput(['show', spec])
  if (!res.ok || !res.stdout.trim()) return fallback
  return JSON.parse(res.stdout) as T
}

const stagedFilesRes = gitOutput(['diff', '--cached', '--name-only', '--diff-filter=ACMRD'])
const stagedFiles = stagedFilesRes.ok
  ? stagedFilesRes.stdout
      .split('\n')
      .map(s => s.trim())
      .filter(Boolean)
  : []

const touchesI18n = stagedFiles.some(
  f =>
    f.startsWith('src/i18n/') ||
    f.endsWith('.schema.json') ||
    f === 'src/generated/rules-cheatsheet.json'
)

if (!touchesI18n) {
  process.exit(0)
}

// 1. Verify generated manifest is up to date if any schema or cheatsheet file is staged.
const touchesGeneratedSource = stagedFiles.some(
  f => f.endsWith('.schema.json') || f === 'src/generated/rules-cheatsheet.json'
)

if (touchesGeneratedSource) {
  const schemaDir = join(rootDir, 'src/types/godoxy')
  const indexedSchemasRes = gitOutput(['ls-files', '--', 'src/types/godoxy/*.schema.json'])
  const schemaFiles = indexedSchemasRes.ok
    ? indexedSchemasRes.stdout
        .split('\n')
        .map(s => s.trim())
        .filter(Boolean)
        .map(s => basename(s))
        .toSorted()
    : []
  const mergedSchemaEntries: Record<string, string> = {}

  for (const file of schemaFiles) {
    const relPath = `src/types/godoxy/${file}`
    const raw = readGitJson<unknown>(`:${relPath}`, null)
    if (!raw) continue
    const schemaName = basename(file).replace(/\.schema\.json$/, '')
    annotateSchemaI18n(raw, schemaName)
    const dereferenced = await dereference(
      join(schemaDir, file),
      raw as Parameters<typeof dereference>[1],
      {}
    )
    Object.assign(mergedSchemaEntries, extractSchemaEntries(dereferenced))
  }

  const cheatsheet = readGitJson<CheatsheetDocument>(':src/generated/rules-cheatsheet.json', {
    sections: [],
  })
  const expectedManifest: GeneratedManifest = {
    schema: buildHashMap(mergedSchemaEntries),
    cheatsheet: buildHashMap(extractCheatsheetEntries(cheatsheet)),
  }
  const stagedManifest = readGitJson<GeneratedManifest>(':src/i18n/generated-manifest.json', {
    schema: {},
    cheatsheet: {},
  })

  if (JSON.stringify(expectedManifest) !== JSON.stringify(stagedManifest)) {
    console.error(
      'i18n pre-commit guard failed: generated schema/cheatsheet changed but src/i18n/generated-manifest.json is out of date.\nRun `bun run i18n:extract` and stage the updated files.'
    )
    process.exit(1)
  }
}

// 2. Check hand-written UI catalog (en.json vs zh-CN.json / zh-TW.json)
const violations: GuardViolation[] = []
const baseEnUi = flattenCatalog(
  readGitJson<Record<string, unknown>>('HEAD:src/i18n/locales/en.json', {})
)
const stagedEnUi = flattenCatalog(
  readGitJson<Record<string, unknown>>(':src/i18n/locales/en.json', {})
)

for (const locale of targetLocales) {
  const baseLoc = flattenCatalog(
    readGitJson<Record<string, unknown>>(`HEAD:src/i18n/locales/${locale}.json`, {})
  )
  const stagedLoc = flattenCatalog(
    readGitJson<Record<string, unknown>>(`:src/i18n/locales/${locale}.json`, {})
  )
  const v = checkUiCatalogGuard({
    locale,
    baseEn: baseEnUi,
    stagedEn: stagedEnUi,
    baseLocale: baseLoc,
    stagedLocale: stagedLoc,
  })
  if (allowStale) v.stale = []
  violations.push(v)
}

// 3. Check generated namespaces (schema & cheatsheet) against manifest hash diff
const baseManifest = readGitJson<GeneratedManifest>('HEAD:src/i18n/generated-manifest.json', {
  schema: {},
  cheatsheet: {},
})
const stagedManifest = readGitJson<GeneratedManifest>(':src/i18n/generated-manifest.json', {
  schema: {},
  cheatsheet: {},
})

for (const locale of targetLocales) {
  for (const namespace of ['schema', 'cheatsheet'] as const) {
    const baseLoc = readGitJson<LocaleCatalog>(
      `HEAD:src/i18n/locales/${locale}/${namespace}.json`,
      {}
    )
    const stagedLoc = readGitJson<LocaleCatalog>(
      `:src/i18n/locales/${locale}/${namespace}.json`,
      {}
    )
    const v = checkGeneratedCatalogGuard({
      locale,
      namespace,
      baseHashes: baseManifest[namespace],
      stagedHashes: stagedManifest[namespace],
      baseLocale: baseLoc,
      stagedLocale: stagedLoc,
    })
    if (allowStale) v.stale = []
    violations.push(v)
  }
}

const report = formatGuardViolations(violations)
if (report) {
  console.error(report)
  process.exit(1)
}
