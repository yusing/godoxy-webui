import { parse as parseYAML, stringify as stringifyYAML } from 'yaml'
import { api } from '@/lib/api-client'
import { isPlainRecord } from '@/lib/components/form'
import { middlewareUseToSnakeCase } from './config-helpers'

export const ROUTE_SCHEMES = ['http', 'h2c', 'https', 'fileserver', 'tcp', 'udp'] as const
export type RouteScheme = (typeof ROUTE_SCHEMES)[number]

export const TLS_PROTOCOLS = ['tlsv1.0', 'tlsv1.1', 'tlsv1.2', 'tlsv1.3'] as const
export type TLSProtocolOption = (typeof TLS_PROTOCOLS)[number]

export const ROUTE_SECTION_IDS = [
  'general',
  'fileserver',
  'http',
  'ssl',
  'mtls',
  'healthcheck',
  'proxmox',
  'idlewatcher',
  'middlewares',
  'rules',
] as const
export type RouteSectionId = (typeof ROUTE_SECTION_IDS)[number]

export function isHttpScheme(scheme?: string): boolean {
  return scheme === undefined || scheme === '' || scheme === 'http' || scheme === 'https' || scheme === 'h2c'
}

export function isStreamScheme(scheme?: string): boolean {
  return scheme === 'tcp' || scheme === 'udp'
}

export function isFileServerScheme(scheme?: string): boolean {
  return scheme === 'fileserver'
}

export function getVisibleRouteSections(scheme?: string): RouteSectionId[] {
  const isHTTP = isHttpScheme(scheme)
  const isStream = isStreamScheme(scheme)
  const isFS = isFileServerScheme(scheme)

  const out: RouteSectionId[] = ['general']
  if (isFS) out.push('fileserver')
  if (isHTTP) out.push('http')
  if (scheme === 'https') out.push('ssl')
  if (isHTTP || isFS) out.push('mtls')
  out.push('healthcheck', 'proxmox')
  if (isHTTP || isStream) out.push('idlewatcher')
  if (isHTTP) out.push('middlewares', 'rules')
  return out
}

export function parseStreamPort(port: unknown): { listenPort: string; proxyPort: string } {
  if (typeof port === 'number' && Number.isFinite(port)) {
    return { listenPort: '', proxyPort: String(port) }
  }
  if (typeof port === 'string') {
    const trimmed = port.trim()
    if (!trimmed) return { listenPort: '', proxyPort: '' }
    const colonIdx = trimmed.indexOf(':')
    if (colonIdx !== -1) {
      return {
        listenPort: trimmed.slice(0, colonIdx).trim(),
        proxyPort: trimmed.slice(colonIdx + 1).trim(),
      }
    }
    return { listenPort: '', proxyPort: trimmed }
  }
  return { listenPort: '', proxyPort: '' }
}

export function encodeStreamPort(
  listenPort: string,
  proxyPort: string,
  scheme?: string
): string | number | undefined {
  const listen = listenPort.trim()
  const proxy = proxyPort.trim()

  if (scheme === 'fileserver') {
    return listen ? `${listen}:` : undefined
  }

  if (!listen && !proxy) return undefined
  if (listen && proxy) return `${listen}:${proxy}`
  if (listen && !proxy) return `${listen}:`
  if (/^\d+$/.test(proxy)) {
    return isStreamScheme(scheme) ? `:${proxy}` : Number(proxy)
  }
  return `:${proxy}`
}

export function middlewaresMapToList(
  map: unknown
): Record<string, unknown>[] | undefined {
  if (!isPlainRecord(map)) return undefined
  const out: Record<string, unknown>[] = []
  for (const key of Object.keys(map)) {
    if (!Object.hasOwn(map, key)) continue
    const val = map[key]
    const normalizedUse = middlewareUseToSnakeCase(key)
    if (isPlainRecord(val)) {
      out.push({ ...val, use: normalizedUse })
    } else {
      out.push({ use: normalizedUse })
    }
  }
  return out.length > 0 ? out : undefined
}

export function middlewaresListToMap(
  list: Record<string, unknown>[] | undefined
): Record<string, Record<string, unknown>> | undefined {
  if (!Array.isArray(list) || list.length === 0) return undefined
  const out: Record<string, Record<string, unknown>> = {}
  for (const item of list) {
    if (!isPlainRecord(item)) continue
    const rawUse = typeof item.use === 'string' ? item.use : ''
    const use = middlewareUseToSnakeCase(rawUse)
    if (!use) continue
    const rest: Record<string, unknown> = {}
    for (const k of Object.keys(item)) {
      if (!Object.hasOwn(item, k) || k === 'use') continue
      if (item[k] !== undefined) {
        rest[k] = item[k]
      }
    }
    out[use] = rest
  }
  return Object.keys(out).length > 0 ? out : undefined
}

export function stringifyRouteRules(rules: unknown): string {
  if (typeof rules === 'string') return rules
  if (Array.isArray(rules) && rules.length > 0) {
    try {
      return stringifyYAML(rules).trimEnd()
    } catch {
      return ''
    }
  }
  return ''
}

export function csvToArray(raw: string): string[] | undefined {
  const items = raw
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length > 0)
  return items.length > 0 ? items : undefined
}

export function arrayToCsv(arr: unknown): string {
  if (!Array.isArray(arr)) return ''
  return arr.map(String).join(', ')
}

export function linesToArray(raw: string): string[] | undefined {
  const items = raw
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0)
  return items.length > 0 ? items : undefined
}

export function arrayToLines(arr: unknown): string {
  if (!Array.isArray(arr)) return ''
  return arr.map(String).join('\n')
}

export function makeDuplicateKey(baseKey: string, existingKeys: readonly string[]): string {
  const candidate = `${baseKey}-copy`
  if (!existingKeys.includes(candidate)) return candidate
  let idx = 2
  while (existingKeys.includes(`${candidate}-${idx}`)) {
    idx += 1
  }
  return `${candidate}-${idx}`
}

let cachedMtlsKeys: string[] | null = null
let pendingMtlsPromise: Promise<string[]> | null = null

export function clearMtlsProfileCache(): void {
  cachedMtlsKeys = null
  pendingMtlsPromise = null
}

export async function getCachedMtlsProfileKeys(): Promise<string[]> {
  if (cachedMtlsKeys !== null) return cachedMtlsKeys
  if (!pendingMtlsPromise) {
    pendingMtlsPromise = api.file
      .get({ type: 'config', filename: 'config.yml' }, { format: 'text' })
      .then((res) => {
        const text = typeof res.data === 'string' ? res.data : ''
        const parsed = parseYAML(text) as Record<string, unknown> | null
        const profiles = parsed && isPlainRecord(parsed.inbound_mtls_profiles)
          ? Object.keys(parsed.inbound_mtls_profiles)
          : []
        cachedMtlsKeys = profiles
        return profiles
      })
      .catch(() => {
        return []
      })
      .finally(() => {
        pendingMtlsPromise = null
      })
  }
  return pendingMtlsPromise
}
