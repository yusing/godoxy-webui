import { stringify as stringifyYAML } from 'yaml'
import type { ConfigFileType } from '@/lib/config-session.svelte'
import type { JSONSchema } from '@/types/schema'

export interface ConfigSectionMeta {
  id: string
  i18nKey: string
  diffPaths: string[]
}

export const CONFIG_SECTIONS: readonly ConfigSectionMeta[] = [
  { id: 'autocert', i18nKey: 'config.sections.autocert', diffPaths: ['autocert', 'inbound_mtls_profiles'] },
  { id: 'access-control', i18nKey: 'config.sections.accessControl', diffPaths: ['acl'] },
  { id: 'entrypoint', i18nKey: 'config.sections.entrypoint', diffPaths: ['entrypoint'] },
  {
    id: 'route-providers',
    i18nKey: 'config.sections.routeProviders',
    diffPaths: ['providers.include', 'providers.docker', 'providers.agents'],
  },
  { id: 'proxmox', i18nKey: 'config.sections.proxmox', diffPaths: ['providers.proxmox'] },
  { id: 'maxmind', i18nKey: 'config.sections.maxmind', diffPaths: ['providers.maxmind'] },
  { id: 'notifications', i18nKey: 'config.sections.notifications', diffPaths: ['providers.notification'] },
  { id: 'match-domains', i18nKey: 'config.sections.matchDomains', diffPaths: ['match_domains'] },
  { id: 'default-values', i18nKey: 'config.sections.defaultValues', diffPaths: ['defaults'] },
] as const

export const PROVIDER_SECTIONS: readonly ConfigSectionMeta[] = [
  { id: 'route-list', i18nKey: 'config.sections.routeList', diffPaths: [] },
  { id: 'new-route', i18nKey: 'config.sections.newRoute', diffPaths: [] },
] as const

export const MIDDLEWARE_SECTIONS: readonly ConfigSectionMeta[] = [
  { id: 'middleware-list', i18nKey: 'config.sections.middlewareList', diffPaths: [] },
] as const

export function getSectionsForFileType(type: ConfigFileType): readonly ConfigSectionMeta[] {
  if (type === 'provider') return PROVIDER_SECTIONS
  if (type === 'middleware') return MIDDLEWARE_SECTIONS
  return CONFIG_SECTIONS
}

export function sectionHasChanges(changedPaths: readonly string[], diffPaths: readonly string[]): boolean {
  if (changedPaths.length === 0 || diffPaths.length === 0) return false
  for (const changed of changedPaths) {
    for (const target of diffPaths) {
      if (changed === target || changed.startsWith(`${target}.`)) {
        return true
      }
    }
  }
  return false
}

export const CONFIG_FILENAME_RE = /^[a-zA-Z0-9\-_]+$/

export function validateNewConfigFilename(
  rawName: string,
  existingFiles: readonly string[]
): 'empty' | 'invalid' | 'duplicate' | null {
  const trimmed = rawName.trim()
  if (!trimmed) return 'empty'
  if (!CONFIG_FILENAME_RE.test(trimmed)) return 'invalid'
  const candidate = `${trimmed}.yml`
  if (existingFiles.includes(candidate)) return 'duplicate'
  return null
}

const LEGACY_MIDDLEWARE_USE_MAP: Record<string, string> = {
  customErrorPage: 'error_page',
  CustomErrorPage: 'error_page',
  errorPage: 'error_page',
  ErrorPage: 'error_page',
  custom_error_page: 'error_page',
  redirectHTTP: 'redirect_http',
  RedirectHTTP: 'redirect_http',
  setXForwarded: 'set_x_forwarded',
  SetXForwarded: 'set_x_forwarded',
  hideXForwarded: 'hide_x_forwarded',
  HideXForwarded: 'hide_x_forwarded',
  cidrWhitelist: 'cidr_whitelist',
  CIDRWhitelist: 'cidr_whitelist',
  cloudflareRealIP: 'cloudflare_real_ip',
  CloudflareRealIP: 'cloudflare_real_ip',
  realIP: 'real_ip',
  RealIP: 'real_ip',
  request: 'request',
  Request: 'request',
  modifyRequest: 'request',
  ModifyRequest: 'request',
  modify_request: 'request',
  response: 'response',
  Response: 'response',
  modifyResponse: 'response',
  ModifyResponse: 'response',
  modify_response: 'response',
  oidc: 'oidc',
  OIDC: 'oidc',
  rateLimit: 'rate_limit',
  RateLimit: 'rate_limit',
  hcaptcha: 'h_captcha',
  hCaptcha: 'h_captcha',
  modifyHTML: 'modify_html',
  ModifyHTML: 'modify_html',
}

export function middlewareUseToSnakeCase(raw: string): string {
  const trimmed = raw.trim()
  if (Object.hasOwn(LEGACY_MIDDLEWARE_USE_MAP, trimmed)) {
    return LEGACY_MIDDLEWARE_USE_MAP[trimmed]!
  }
  return trimmed
}

const LOCAL_STRIPPED_AUTOCERT_KEYS = new Set([
  'email',
  'domains',
  'cert_path',
  'key_path',
  'resolvers',
  'options',
  'ca_dir_url',
  'certificate_key_type',
  'ca_certs',
  'eab_kid',
  'eab_hmac',
])

/**
 * Switches an autocert config to a new provider.
 * When switching to 'local', strips email, domains, cert_path, key_path, resolvers
 * (and DNS options) while preserving 'extra'.
 */
export function switchAutocertProvider(
  current: Record<string, unknown> | undefined,
  nextProvider: string
): Record<string, unknown> {
  if (nextProvider === 'local') {
    const next: Record<string, unknown> = { provider: 'local' }
    if (current && Object.hasOwn(current, 'extra') && current.extra !== undefined) {
      next.extra = current.extra
    }
    return next
  }

  const next: Record<string, unknown> = {}
  if (current) {
    for (const key of Object.keys(current)) {
      if (!Object.hasOwn(current, key)) continue
      if (key === 'options') continue
      if (current[key] !== undefined) {
        next[key] = current[key]
      }
    }
  }
  next.provider = nextProvider
  return next
}

export function stripAutocertLocalFields(
  current: Record<string, unknown> | undefined
): Record<string, unknown> {
  const next: Record<string, unknown> = { provider: 'local' }
  if (!current) return next
  for (const key of Object.keys(current)) {
    if (!Object.hasOwn(current, key)) continue
    if (LOCAL_STRIPPED_AUTOCERT_KEYS.has(key) || key === 'provider') continue
    if (current[key] !== undefined) {
      next[key] = current[key]
    }
  }
  return next
}

export function getAutocertProviders(autocertSchema: JSONSchema | null | undefined): string[] {
  const withoutExtra = autocertSchema?.definitions?.AutocertConfigWithoutExtra
  const branches = withoutExtra?.anyOf
  if (!Array.isArray(branches)) return ['local']
  const providers: string[] = []
  for (const branch of branches) {
    const c = branch?.properties?.provider?.const
    if (typeof c === 'string' && !providers.includes(c)) {
      providers.push(c)
    }
  }
  return providers.length > 0 ? providers : ['local']
}

export function getAutocertProviderBranch(
  autocertSchema: JSONSchema | null | undefined,
  provider: string
): JSONSchema | undefined {
  const withoutExtra = autocertSchema?.definitions?.AutocertConfigWithoutExtra
  const branches = withoutExtra?.anyOf
  if (!Array.isArray(branches)) return undefined
  return branches.find((branch) => branch?.properties?.provider?.const === provider)
}

export function getValueAtPath(obj: unknown, path: string): unknown {
  if (!path || obj === null || obj === undefined || typeof obj !== 'object') {
    return undefined
  }
  let cursor: unknown = obj
  for (const segment of path.split('.')) {
    if (cursor === null || cursor === undefined || typeof cursor !== 'object') {
      return undefined
    }
    if (!Object.hasOwn(cursor as Record<string, unknown>, segment)) {
      return undefined
    }
    cursor = (cursor as Record<string, unknown>)[segment]
  }
  return cursor
}

export function formatDiffValue(value: unknown): string {
  if (value === undefined) return '(unset)'
  if (value === null) return 'null'
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value)
  }
  try {
    return stringifyYAML(value).trimEnd()
  } catch {
    return String(value)
  }
}

export interface LoadedConfigSchemas {
  ACLSchema: JSONSchema
  AutocertSchema: JSONSchema
  ConfigSchema: JSONSchema
  MaxmindSchema: JSONSchema
  MiddlewareComposeSchema: JSONSchema
  RoutesSchema: JSONSchema
}

let cachedSchemasPromise: Promise<LoadedConfigSchemas> | null = null

export function loadConfigSchemas(): Promise<LoadedConfigSchemas> {
  if (!cachedSchemasPromise) {
    cachedSchemasPromise = import('@/types/godoxy').then((mod) => ({
      ACLSchema: mod.ACLSchema as unknown as JSONSchema,
      AutocertSchema: mod.AutocertSchema as unknown as JSONSchema,
      ConfigSchema: mod.ConfigSchema as unknown as JSONSchema,
      MaxmindSchema: mod.MaxmindSchema as unknown as JSONSchema,
      MiddlewareComposeSchema: mod.MiddlewareComposeSchema as unknown as JSONSchema,
      RoutesSchema: mod.RoutesSchema as unknown as JSONSchema,
    }))
  }
  return cachedSchemasPromise
}
