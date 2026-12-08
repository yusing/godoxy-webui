import type { IconMetaSearch } from './api'

export function fuzzyMatch(query: string, target: string): boolean {
  const q = query.trim().toLowerCase()
  if (!q) return true
  const t = target.toLowerCase()
  let qi = 0
  for (let ti = 0; ti < t.length && qi < q.length; ti += 1) {
    if (t[ti] === q[qi]) {
      qi += 1
    }
  }
  return qi === q.length
}

const LEGACY_MIDDLEWARE_USE_MAP: Record<string, string> = {
  customErrorPage: 'error_page',
  CustomErrorPage: 'error_page',
  errorPage: 'error_page',
  ErrorPage: 'error_page',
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
  response: 'response',
  Response: 'response',
  modifyResponse: 'response',
  ModifyResponse: 'response',
  oidc: 'oidc',
  OIDC: 'oidc',
  rateLimit: 'rate_limit',
  RateLimit: 'rate_limit',
  hcaptcha: 'h_captcha',
  hCaptcha: 'h_captcha',
  modifyHTML: 'modify_html',
  ModifyHTML: 'modify_html',
}

export function middlewareUseToSnakeCase(use: string): string {
  if (Object.hasOwn(LEGACY_MIDDLEWARE_USE_MAP, use)) {
    return LEGACY_MIDDLEWARE_USE_MAP[use]!
  }
  return use
}

export interface ParsedStreamPort {
  listenPort: string
  proxyPort: string
}

export function parseStreamPort(port?: string | number | null): ParsedStreamPort {
  if (port === undefined || port === null) {
    return { listenPort: '', proxyPort: '' }
  }
  const raw = String(port).trim()
  if (!raw) {
    return { listenPort: '', proxyPort: '' }
  }
  const colonIdx = raw.indexOf(':')
  if (colonIdx === -1) {
    return { listenPort: '', proxyPort: raw }
  }
  return {
    listenPort: raw.slice(0, colonIdx).trim(),
    proxyPort: raw.slice(colonIdx + 1).trim(),
  }
}

export function formatStreamPort(
  listenPort?: string | number | null,
  proxyPort?: string | number | null
): string {
  const listen = listenPort === undefined || listenPort === null ? '' : String(listenPort).trim()
  const proxy = proxyPort === undefined || proxyPort === null ? '' : String(proxyPort).trim()
  if (!listen && !proxy) return ''
  if (listen && proxy) return `${listen}:${proxy}`
  if (listen) return `${listen}:`
  return `:${proxy}`
}

const CATALOG_ICON_URL_RE = /^@(?:selfhst|walkxcode|target)\/.+\.(?:svg|png|webp)$/i
const CATALOG_KEYWORD_RE = /^@(?:selfhst|walkxcode)\/(.+?)(?:-(?:light|dark))?\.(?:svg|webp|png)$/i

export function isValidIconUrl(url: string): boolean {
  const trimmed = url.trim()
  if (!trimmed) return false
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) return true
  if (trimmed.startsWith('/') && trimmed.length > 1) return true
  return CATALOG_ICON_URL_RE.test(trimmed)
}

export function extractIconSearchKeyword(url: string): string {
  const trimmed = url.trim()
  const match = CATALOG_KEYWORD_RE.exec(trimmed)
  return match?.[1] ?? trimmed
}

/**
 * Icon search keyword prefilled for an app without a saved icon: the first
 * dot-separated segment of its name, lowercased, with spaces and underscores
 * turned into dashes (`Paperless NGX` -> `paperless-ngx`, `immich.lan` -> `immich`).
 */
export function appIconSearchKeyword(appName: string): string {
  return appName.split('.')[0]!.toLowerCase().replaceAll(' ', '-').replaceAll('_', '-')
}

export function buildCatalogIconUrl(
  icon: Pick<IconMetaSearch, 'Source' | 'Ref' | 'SVG' | 'WebP' | 'PNG' | 'Light' | 'Dark'>,
  variant?: 'light' | 'dark'
): string {
  const ext = icon.SVG ? 'svg' : icon.WebP ? 'webp' : 'png'
  const useLight = variant === 'light' && icon.Light
  const useDark = variant === 'dark' && icon.Dark
  const suffix = useLight ? '-light' : useDark ? '-dark' : ''
  return `${icon.Source}/${icon.Ref}${suffix}.${ext}`
}
