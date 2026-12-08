import { describe, expect, test } from 'bun:test'
import {
  appIconSearchKeyword,
  buildCatalogIconUrl,
  extractIconSearchKeyword,
  formatStreamPort,
  fuzzyMatch,
  isValidIconUrl,
  middlewareUseToSnakeCase,
  parseStreamPort,
} from './match'

describe('match & helpers', () => {
  test('fuzzyMatch matches case-insensitive subsequences', () => {
    expect(fuzzyMatch('', 'anything')).toBe(true)
    expect(fuzzyMatch('gdf', 'GoDoxy FileServer')).toBe(true)
    expect(fuzzyMatch('xyz', 'GoDoxy')).toBe(false)
  })

  test('middlewareUseToSnakeCase normalizes all legacy middleware names', () => {
    expect(middlewareUseToSnakeCase('customErrorPage')).toBe('error_page')
    expect(middlewareUseToSnakeCase('CustomErrorPage')).toBe('error_page')
    expect(middlewareUseToSnakeCase('redirectHTTP')).toBe('redirect_http')
    expect(middlewareUseToSnakeCase('setXForwarded')).toBe('set_x_forwarded')
    expect(middlewareUseToSnakeCase('hideXForwarded')).toBe('hide_x_forwarded')
    expect(middlewareUseToSnakeCase('CIDRWhitelist')).toBe('cidr_whitelist')
    expect(middlewareUseToSnakeCase('cloudflareRealIP')).toBe('cloudflare_real_ip')
    expect(middlewareUseToSnakeCase('RealIP')).toBe('real_ip')
    expect(middlewareUseToSnakeCase('modifyRequest')).toBe('request')
    expect(middlewareUseToSnakeCase('ModifyResponse')).toBe('response')
    expect(middlewareUseToSnakeCase('OIDC')).toBe('oidc')
    expect(middlewareUseToSnakeCase('rateLimit')).toBe('rate_limit')
    expect(middlewareUseToSnakeCase('hCaptcha')).toBe('h_captcha')
    expect(middlewareUseToSnakeCase('modifyHTML')).toBe('modify_html')
    expect(middlewareUseToSnakeCase('already_snake')).toBe('already_snake')
  })

  test('parseStreamPort and formatStreamPort handle all StreamPort forms', () => {
    expect(parseStreamPort('8080:80')).toEqual({ listenPort: '8080', proxyPort: '80' })
    expect(parseStreamPort(':80')).toEqual({ listenPort: '', proxyPort: '80' })
    expect(parseStreamPort('8080:')).toEqual({ listenPort: '8080', proxyPort: '' })
    expect(parseStreamPort(3000)).toEqual({ listenPort: '', proxyPort: '3000' })
    expect(parseStreamPort(undefined)).toEqual({ listenPort: '', proxyPort: '' })

    expect(formatStreamPort('8080', '80')).toBe('8080:80')
    expect(formatStreamPort('', '80')).toBe(':80')
    expect(formatStreamPort('8080', '')).toBe('8080:')
    expect(formatStreamPort('', '')).toBe('')
  })

  test('icon URL predicate, keyword extraction, and catalog URL builder', () => {
    expect(isValidIconUrl('https://example.com/a.png')).toBe(true)
    expect(isValidIconUrl('http://localhost/icon.svg')).toBe(true)
    expect(isValidIconUrl('/icon0.svg')).toBe(true)
    expect(isValidIconUrl('/')).toBe(false)
    expect(isValidIconUrl('@selfhst/grafana.svg')).toBe(true)
    expect(isValidIconUrl('@walkxcode/plex-dark.webp')).toBe(true)
    expect(isValidIconUrl('@target/favicon.png')).toBe(true)
    expect(isValidIconUrl('grafana')).toBe(false)

    expect(extractIconSearchKeyword('@selfhst/grafana-dark.svg')).toBe('grafana')
    expect(extractIconSearchKeyword('@walkxcode/jellyfin-light.webp')).toBe('jellyfin')
    expect(extractIconSearchKeyword('https://example.com/a.png')).toBe('https://example.com/a.png')

    expect(appIconSearchKeyword('Paperless NGX')).toBe('paperless-ngx')
    expect(appIconSearchKeyword('immich.lan')).toBe('immich')
    expect(appIconSearchKeyword('Home_Assistant')).toBe('home-assistant')

    expect(
      buildCatalogIconUrl(
        { Source: '@selfhst', Ref: 'grafana', SVG: true, WebP: true, PNG: true, Light: true, Dark: false },
        'light'
      )
    ).toBe('@selfhst/grafana-light.svg')

    expect(
      buildCatalogIconUrl(
        { Source: '@walkxcode', Ref: 'plex', SVG: false, WebP: true, PNG: true, Light: false, Dark: true },
        'light'
      )
    ).toBe('@walkxcode/plex.webp')
  })
})
