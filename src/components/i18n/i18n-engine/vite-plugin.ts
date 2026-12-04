/*
 * Vite plugin that validates locale files and page side keys on every build and dev start,
 * then writes the runtime catalog to src/generated/i18n-catalog.json.
 *
 * Failing rules (build aborts): everything i18n:check reports as an error, plus page keys
 * that are used in the source but not declared in keys.json.
 * Soft rules (warnings only): translation gaps, ordering, unused keys.
 */

import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { extname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Plugin, ViteDevServer } from 'vite'
import { buildCatalog, toCatalogJson } from './catalog'
import { PAGE_KEY_PREFIX } from './keys'
import { readKeysJson, readLocaleFiles } from './source'
import { error, splitIssues } from './validate'

export type I18nPluginOptions = {
  localesDir?: string
  keysPath?: string
  scanDir?: string
  catalogPath?: string
}

const PLUGIN_NAME = 'godoxy-i18n'
const SOURCE_EXTENSIONS = new Set(['.ts', '.tsx', '.mts', '.cts'])
const PAGE_KEY_PATTERN = /['"`](i18n_[a-z0-9_.]+)['"`]/g

function walkFiles(dir: string, acc: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name.startsWith('.')) {
        continue
      }
      walkFiles(path, acc)
      continue
    }
    if (SOURCE_EXTENSIONS.has(extname(entry.name))) {
      acc.push(path)
    }
  }
  return acc
}

function collectPageKeys(scanDir: string, skipDir: string): Map<string, string[]> {
  const used = new Map<string, string[]>()
  for (const file of walkFiles(scanDir)) {
    if (file.startsWith(skipDir)) {
      continue
    }
    const lines = readFileSync(file, 'utf8').split(/\r?\n/)
    for (const [index, line] of lines.entries()) {
      PAGE_KEY_PATTERN.lastIndex = 0
      let match = PAGE_KEY_PATTERN.exec(line)
      while (match) {
        const key = match[1] ?? ''
        const locations = used.get(key) ?? []
        locations.push(`${file}:${index + 1}`)
        used.set(key, locations)
        match = PAGE_KEY_PATTERN.exec(line)
      }
    }
  }
  return used
}

function declaredPageKeys(keysPath: string): Set<string> {
  const declared = new Set<string>()
  const raw = readKeysJson(keysPath)
  if (!Array.isArray(raw)) {
    return declared
  }
  for (const item of raw) {
    if (typeof item !== 'object' || item === null) {
      continue
    }
    const record = item as { group?: unknown; keys?: unknown }
    if (typeof record.group !== 'string' || !Array.isArray(record.keys)) {
      continue
    }
    for (const key of record.keys) {
      if (typeof key === 'string') {
        declared.add(`${PAGE_KEY_PREFIX}${record.group}.${key}`)
      }
    }
  }
  return declared
}

export function i18nPlugin(options: I18nPluginOptions = {}): Plugin {
  const i18nRoot = resolve(fileURLToPath(new URL('..', import.meta.url)))
  const localesDir = options.localesDir ?? join(i18nRoot, 'locales')
  const keysPath = options.keysPath ?? join(i18nRoot, 'keys.json')
  const scanDir = options.scanDir ?? resolve(i18nRoot, '..', '..')
  const catalogPath =
    options.catalogPath ?? resolve(i18nRoot, '..', '..', 'generated', 'i18n-catalog.json')

  let isBuild = false
  let server: ViteDevServer | undefined

  const check = (): { issues: ReturnType<typeof buildCatalog>['issues']; serialized: string } => {
    const built = buildCatalog({ keys: readKeysJson(keysPath), files: readLocaleFiles(localesDir) })
    const issues = [...built.issues]

    const declared = declaredPageKeys(keysPath)
    const used = collectPageKeys(scanDir, join(i18nRoot, 'i18n-engine'))

    for (const [key, locations] of used) {
      if (!declared.has(key)) {
        issues.push(
          error('source.unknown_key', `unknown page key "${key}" used in ${locations.join(', ')}`)
        )
      }
    }
    for (const key of declared) {
      if (!used.has(key)) {
        issues.push({
          severity: 'warn',
          code: 'source.unused_key',
          message: `unused page key "${key}"`,
        })
      }
    }

    return { issues, serialized: toCatalogJson(built.catalog) }
  }

  const writeCatalog = (serialized: string): void => {
    let current = ''
    try {
      current = readFileSync(catalogPath, 'utf8')
    } catch {
      current = ''
    }
    if (current === serialized) {
      return
    }
    mkdirSync(resolve(catalogPath, '..'), { recursive: true })
    writeFileSync(catalogPath, serialized)
  }

  const run = (fail: boolean): void => {
    const result = check()
    const { errors, warnings } = splitIssues(result.issues)
    if (warnings.length > 0) {
      console.warn(['i18n: warnings', ...warnings.map(item => `  - ${item}`)].join('\n'))
    }
    if (errors.length > 0) {
      const message = ['i18n: locale validation failed', ...errors.map(item => `  - ${item}`)].join(
        '\n'
      )
      if (fail) {
        throw new Error(message)
      }
      console.error(message)
      return
    }
    writeCatalog(result.serialized)
  }

  return {
    name: PLUGIN_NAME,

    configResolved(config) {
      isBuild = config.command === 'build'
    },

    buildStart() {
      run(isBuild)
    },

    configureServer(devServer) {
      server = devServer
      devServer.watcher.add(localesDir)
    },

    handleHotUpdate(context) {
      const changed = resolve(context.file)
      if (!changed.startsWith(localesDir) && changed !== resolve(keysPath)) {
        return
      }
      run(false)
      server?.ws.send({ type: 'full-reload' })
      return []
    },
  }
}
