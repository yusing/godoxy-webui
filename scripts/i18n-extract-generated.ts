import { globSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { dereference } from '@apidevtools/json-schema-ref-parser'
import {
  annotateSchemaI18n,
  buildHashMap,
  type CheatsheetDocument,
  diffGeneratedManifest,
  extractCheatsheetEntries,
  extractSchemaEntries,
  type GeneratedManifest,
} from '../src/i18n/generated'

const rootDir = join(import.meta.dir, '..')
const schemaDir = join(rootDir, 'src/types/godoxy')
const cheatsheetPath = join(rootDir, 'src/generated/rules-cheatsheet.json')
const enGeneratedDir = join(rootDir, 'src/i18n/locales/en')
const manifestPath = join(rootDir, 'src/i18n/generated-manifest.json')
const checkOnly = process.argv.includes('--check')

const schemaFiles = globSync('*.schema.json', { cwd: schemaDir }).toSorted()
const mergedSchemaEntries: Record<string, string> = {}

for (const file of schemaFiles) {
  const inputPath = join(schemaDir, file)
  const outputPath = inputPath.replace('.json', '.deref.json')
  const schemaName = basename(file).replace(/\.schema\.json$/, '')
  const raw = JSON.parse(readFileSync(inputPath, 'utf8')) as unknown
  annotateSchemaI18n(raw, schemaName)
  const dereferenced = await dereference(inputPath, raw as Parameters<typeof dereference>[1], {})
  if (!checkOnly) {
    writeFileSync(outputPath, JSON.stringify(dereferenced, null, 0))
  }
  Object.assign(mergedSchemaEntries, extractSchemaEntries(dereferenced))
}

const sortedSchemaEntries = Object.fromEntries(
  Object.entries(mergedSchemaEntries).toSorted(([a], [b]) => a.localeCompare(b))
)

const cheatsheet = JSON.parse(readFileSync(cheatsheetPath, 'utf8')) as CheatsheetDocument
const cheatsheetEntries = extractCheatsheetEntries(cheatsheet)

const nextManifest: GeneratedManifest = {
  schema: buildHashMap(sortedSchemaEntries),
  cheatsheet: buildHashMap(cheatsheetEntries),
}

if (checkOnly) {
  const prevManifest: GeneratedManifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
  for (const locale of ['zh-CN', 'zh-TW'] as const) {
    const schemaLocale = JSON.parse(
      readFileSync(join(rootDir, 'src/i18n/locales', locale, 'schema.json'), 'utf8')
    ) as Record<string, string>
    const cheatsheetLocale = JSON.parse(
      readFileSync(join(rootDir, 'src/i18n/locales', locale, 'cheatsheet.json'), 'utf8')
    ) as Record<string, string>
    const schemaDiff = diffGeneratedManifest(prevManifest.schema, sortedSchemaEntries, schemaLocale)
    const cheatDiff = diffGeneratedManifest(
      prevManifest.cheatsheet,
      cheatsheetEntries,
      cheatsheetLocale
    )
    console.log(
      `[${locale}] schema: +${schemaDiff.added.length} added, ~${schemaDiff.stale.length} stale, -${schemaDiff.orphaned.length} orphaned | cheatsheet: +${cheatDiff.added.length} added, ~${cheatDiff.stale.length} stale, -${cheatDiff.orphaned.length} orphaned`
    )
  }
} else {
  mkdirSync(enGeneratedDir, { recursive: true })
  writeFileSync(
    join(enGeneratedDir, 'schema.json'),
    JSON.stringify(sortedSchemaEntries, null, 2) + '\n'
  )
  writeFileSync(
    join(enGeneratedDir, 'cheatsheet.json'),
    JSON.stringify(cheatsheetEntries, null, 2) + '\n'
  )
  writeFileSync(manifestPath, JSON.stringify(nextManifest, null, 2) + '\n')
  console.log(
    `Extracted ${Object.keys(sortedSchemaEntries).length} schema strings and ${Object.keys(cheatsheetEntries).length} cheatsheet strings.`
  )
}
