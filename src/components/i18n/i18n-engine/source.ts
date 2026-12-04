/*
 * Node side locale sources, used by the build plugin and by translation checks.
 */

import { readFileSync, readdirSync } from 'node:fs'
import { extname, join } from 'node:path'
import type { RawLocaleFile } from './catalog'

export function readLocaleFiles(localesDir: string): RawLocaleFile[] {
  return readdirSync(localesDir, { withFileTypes: true })
    .filter(entry => entry.isFile() && !entry.name.startsWith('.'))
    .map(entry => ({
      fileName: entry.name,
      text: readFileSync(join(localesDir, entry.name), 'utf8'),
    }))
    .toSorted((a, b) => a.fileName.localeCompare(b.fileName))
}

export function readKeysJson(keysPath: string): unknown {
  return JSON.parse(readFileSync(keysPath, 'utf8')) as unknown
}

export function isIniFile(fileName: string): boolean {
  return extname(fileName).toLowerCase() === '.ini'
}
