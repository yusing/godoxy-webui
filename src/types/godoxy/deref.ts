import { dereference } from '@apidevtools/json-schema-ref-parser'
import fs from 'bun'
import { basename } from 'node:path'
import { annotateSchemaI18n } from '../../i18n/generated'

const inputFile = process.argv[2]
if (!inputFile) {
  console.error('Usage: node deref.ts <input_file>')
  process.exit(1)
}

const outputFile = inputFile.replace('.json', '.deref.json')
const schemaName = basename(inputFile)
  .replace(/\.schema\.json$/, '')
  .replace(/\.json$/, '')

try {
  const raw = JSON.parse(await fs.file(inputFile).text()) as unknown
  annotateSchemaI18n(raw, schemaName)
  const schema = await dereference(inputFile, raw as Parameters<typeof dereference>[1], {})
  await fs.write(outputFile, JSON.stringify(schema, null, 0))
} catch (error) {
  console.error(error)
  process.exitCode = 1
}
