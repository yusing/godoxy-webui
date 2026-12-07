import { describe, expect, it } from 'bun:test'
import {
  cookiesToRows,
  DEFAULT_MOCK_REQUEST,
  findPresetByIdOrName,
  multiMapToRows,
  PLAYGROUND_PRESETS,
  rowsToCookies,
  rowsToMultiMap,
} from './presets'

const EXPECTED_PRESET_NAMES = [
  'Simple Path Rewrite',
  'Block Specific Method',
  'Header-Based Routing',
  'Testing Invalid Rules',
  'CORS Preflight',
  'A/B Routing via Cookie',
  'Maintenance Mode',
  'Request Mutations',
  'Log then Proxy',
  'Env-based Upstream',
  'WebSocket Upgrade',
] as const

describe('playground presets', () => {
  it('includes all 11 spec presets with required fields', () => {
    expect(PLAYGROUND_PRESETS).toHaveLength(11)
    expect(PLAYGROUND_PRESETS.map((p) => p.name)).toEqual([...EXPECTED_PRESET_NAMES])

    const ids = new Set<string>()
    for (const preset of PLAYGROUND_PRESETS) {
      expect(preset.id.length).toBeGreaterThan(0)
      expect(ids.has(preset.id)).toBe(false)
      ids.add(preset.id)
      expect(preset.description.trim().length).toBeGreaterThan(0)
      expect(preset.rules.trim().length).toBeGreaterThan(0)
      expect(preset.mockRequest.method.length).toBeGreaterThan(0)
      expect(preset.mockRequest.path.startsWith('/')).toBe(true)
    }
  })

  it('defines exact default mockRequest from spec', () => {
    expect(DEFAULT_MOCK_REQUEST).toEqual({
      method: 'GET',
      path: '/',
      host: 'localhost',
      headers: {},
      query: {},
      cookies: [],
      body: '',
      remoteIP: '127.0.0.1',
    })
  })

  it('finds presets by id or name case-insensitively', () => {
    expect(findPresetByIdOrName('cors-preflight')?.name).toBe('CORS Preflight')
    expect(findPresetByIdOrName('websocket upgrade')?.id).toBe('websocket-upgrade')
    expect(findPresetByIdOrName('nonexistent')).toBeNull()
  })

  it('converts between key-value rows, multimaps, and cookies', () => {
    const rows = multiMapToRows({ 'X-Test': ['a', 'b'], Accept: ['application/json'] })
    expect(rows).toEqual([
      { key: 'X-Test', value: 'a' },
      { key: 'X-Test', value: 'b' },
      { key: 'Accept', value: 'application/json' },
    ])
    expect(rowsToMultiMap([...rows, { key: '  ', value: 'ignored' }])).toEqual({
      'X-Test': ['a', 'b'],
      Accept: ['application/json'],
    })

    const cookieRows = cookiesToRows([{ name: 'session', value: 'xyz' }])
    expect(rowsToCookies(cookieRows)).toEqual([{ name: 'session', value: 'xyz' }])
  })

  it('uses valid GoDoxy rule structures for CORS preflight, maintenance mode, and env upstream presets', () => {
    const cors = findPresetByIdOrName('cors-preflight')!
    expect(cors.rules).toContain('header Access-Control-Request-Method')
    expect(cors.rules).toContain('error 204 ""')
    expect(cors.mockRequest.headers['Access-Control-Request-Method']).toEqual(['GET'])

    const maint = findPresetByIdOrName('maintenance-mode')!
    const maintBlocks = maint.rules.split(/\n\s*\n/)
    expect(maintBlocks.length).toBeGreaterThanOrEqual(2)
    expect(maint.rules).toContain('error 503')

    const envUpstream = findPresetByIdOrName('env-based-upstream')!
    expect(envUpstream.rules).toContain('${SERVICE_HOST}:${SERVICE_PORT}')
  })
})
