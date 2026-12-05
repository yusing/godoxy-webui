import { describe, expect, test } from 'bun:test'
import {
  middlewareUseToSnakeCase,
  sectionHasChanges,
  switchAutocertProvider,
  validateNewConfigFilename,
} from './config-helpers'
import {
  arrayToCsv,
  arrayToLines,
  csvToArray,
  encodeStreamPort,
  getVisibleRouteSections,
  linesToArray,
  makeDuplicateKey,
  middlewaresListToMap,
  middlewaresMapToList,
  parseStreamPort,
  stringifyRouteRules,
  type RouteSectionId,
} from './route-form-helpers'

describe('getVisibleRouteSections (10-section scheme matrix)', () => {
  test('http / undefined / h2c show all HTTP sections except fileserver and ssl', () => {
    const expected: RouteSectionId[] = [
      'general',
      'http',
      'mtls',
      'healthcheck',
      'proxmox',
      'idlewatcher',
      'middlewares',
      'rules',
    ]
    expect(getVisibleRouteSections(undefined)).toEqual(expected)
    expect(getVisibleRouteSections('http')).toEqual(expected)
    expect(getVisibleRouteSections('h2c')).toEqual(expected)
  })

  test('https includes ssl in addition to HTTP sections', () => {
    expect(getVisibleRouteSections('https')).toEqual([
      'general',
      'http',
      'ssl',
      'mtls',
      'healthcheck',
      'proxmox',
      'idlewatcher',
      'middlewares',
      'rules',
    ])
  })

  test('fileserver shows general, fileserver, mtls, healthcheck, proxmox', () => {
    expect(getVisibleRouteSections('fileserver')).toEqual([
      'general',
      'fileserver',
      'mtls',
      'healthcheck',
      'proxmox',
    ])
  })

  test('tcp and udp show general, healthcheck, proxmox, idlewatcher', () => {
    const expected: RouteSectionId[] = ['general', 'healthcheck', 'proxmox', 'idlewatcher']
    expect(getVisibleRouteSections('tcp')).toEqual(expected)
    expect(getVisibleRouteSections('udp')).toEqual(expected)
  })
})

describe('MiddlewaresMap <-> MiddlewareComposeItem[] & legacy normalization', () => {
  test('normalizes legacy camelCase/PascalCase middleware names to snake_case', () => {
    expect(middlewareUseToSnakeCase('customErrorPage')).toBe('error_page')
    expect(middlewareUseToSnakeCase('ErrorPage')).toBe('error_page')
    expect(middlewareUseToSnakeCase('redirectHTTP')).toBe('redirect_http')
    expect(middlewareUseToSnakeCase('setXForwarded')).toBe('set_x_forwarded')
    expect(middlewareUseToSnakeCase('hideXForwarded')).toBe('hide_x_forwarded')
    expect(middlewareUseToSnakeCase('cidrWhitelist')).toBe('cidr_whitelist')
    expect(middlewareUseToSnakeCase('CloudflareRealIP')).toBe('cloudflare_real_ip')
    expect(middlewareUseToSnakeCase('RealIP')).toBe('real_ip')
    expect(middlewareUseToSnakeCase('modifyRequest')).toBe('request')
    expect(middlewareUseToSnakeCase('ModifyResponse')).toBe('response')
    expect(middlewareUseToSnakeCase('OIDC')).toBe('oidc')
    expect(middlewareUseToSnakeCase('rateLimit')).toBe('rate_limit')
    expect(middlewareUseToSnakeCase('hCaptcha')).toBe('h_captcha')
    expect(middlewareUseToSnakeCase('modifyHTML')).toBe('modify_html')
  })

  test('converts MiddlewaresMap to list and back cleanly', () => {
    const map = {
      CIDRWhitelist: { allow: ['10.0.0.0/8'] },
      modifyResponse: { set_headers: { 'X-Test': '1' } },
    }
    const list = middlewaresMapToList(map)
    expect(list).toEqual([
      { use: 'cidr_whitelist', allow: ['10.0.0.0/8'] },
      { use: 'response', set_headers: { 'X-Test': '1' } },
    ])
    const back = middlewaresListToMap(list)
    expect(back).toEqual({
      cidr_whitelist: { allow: ['10.0.0.0/8'] },
      response: { set_headers: { 'X-Test': '1' } },
    })
    expect(middlewaresListToMap([])).toBeUndefined()
  })
})

describe('switchAutocertProvider (local stripping)', () => {
  test('switching to local strips email, domains, cert_path, key_path, resolvers while keeping extra', () => {
    const current = {
      provider: 'cloudflare',
      email: 'admin@example.com',
      domains: ['*.example.com'],
      cert_path: '/certs/cert.crt',
      key_path: '/certs/priv.key',
      resolvers: ['1.1.1.1:53'],
      options: { auth_token: 'secret' },
      extra: [{ provider: 'local', cert_path: '/extra.crt' }],
    }
    const next = switchAutocertProvider(current, 'local')
    expect(next).toEqual({
      provider: 'local',
      extra: [{ provider: 'local', cert_path: '/extra.crt' }],
    })
  })

  test('switching between DNS providers preserves base fields and clears options', () => {
    const current = {
      provider: 'cloudflare',
      email: 'admin@example.com',
      domains: ['*.example.com'],
      options: { auth_token: 'secret' },
    }
    const next = switchAutocertProvider(current, 'duckdns')
    expect(next).toEqual({
      provider: 'duckdns',
      email: 'admin@example.com',
      domains: ['*.example.com'],
    })
  })
})

describe('StreamPort, CSV/Lines, filename & diff helpers', () => {
  test('parseStreamPort and encodeStreamPort handle all formats', () => {
    expect(parseStreamPort('8080:80')).toEqual({ listenPort: '8080', proxyPort: '80' })
    expect(parseStreamPort(':80')).toEqual({ listenPort: '', proxyPort: '80' })
    expect(parseStreamPort('8080:')).toEqual({ listenPort: '8080', proxyPort: '' })
    expect(parseStreamPort(3000)).toEqual({ listenPort: '', proxyPort: '3000' })

    expect(encodeStreamPort('8080', '80', 'tcp')).toBe('8080:80')
    expect(encodeStreamPort('', '80', 'tcp')).toBe(':80')
    expect(encodeStreamPort('', '80', 'http')).toBe(80)
    expect(encodeStreamPort('8080', '', 'fileserver')).toBe('8080:')
    expect(encodeStreamPort('', '', 'http')).toBeUndefined()
  })

  test('CSV, lines, rules stringify, duplicate key, filename validation, and section diff', () => {
    expect(csvToArray('a, b, , c')).toEqual(['a', 'b', 'c'])
    expect(arrayToCsv(['a', 'b'])).toBe('a, b')
    expect(linesToArray('/var/log/a\n\n/var/log/b')).toEqual(['/var/log/a', '/var/log/b'])
    expect(arrayToLines(['/var/log/a', '/var/log/b'])).toBe('/var/log/a\n/var/log/b')
    expect(stringifyRouteRules('path /a { pass }')).toBe('path /a { pass }')
    expect(stringifyRouteRules([{ name: 'default', do: 'pass' }])).toContain('default')

    expect(makeDuplicateKey('app', ['app'])).toBe('app-copy')
    expect(makeDuplicateKey('app', ['app', 'app-copy'])).toBe('app-copy-2')

    expect(validateNewConfigFilename('my_routes-1', ['other.yml'])).toBeNull()
    expect(validateNewConfigFilename('bad name!', [])).toBe('invalid')
    expect(validateNewConfigFilename('routes', ['routes.yml'])).toBe('duplicate')

    expect(sectionHasChanges(['providers.agents.0'], ['providers.agents'])).toBe(true)
    expect(sectionHasChanges(['acl.allow'], ['providers.agents'])).toBe(false)
  })
})
