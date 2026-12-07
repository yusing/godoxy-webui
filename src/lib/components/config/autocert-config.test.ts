import { describe, expect, test } from 'bun:test'
import { AutocertSchema, ConfigSchema } from '@/types/godoxy'
import { type JSONSchema, isToggleType } from '@/types/schema'
import {
  getAutocertProviderBranch,
  getAutocertProviders,
  switchAutocertProvider,
} from './config-helpers'

const autocertSchema = AutocertSchema as unknown as JSONSchema
const configSchema = ConfigSchema as unknown as JSONSchema

describe('schema-backed certificate provider settings', () => {
  test('primary and extra certificates share the complete finite provider schema', () => {
    const providers = getAutocertProviders(autocertSchema)

    expect(providers).toContain('spaceship')
    expect(providers).toContain('rfc2136')
    expect(providers).toContain('custom')
    expect(providers).toContain('local')
    expect(providers).not.toContain('pseudo')
    expect(providers).not.toContain('route53')
    expect(providers).not.toContain('googledomains')

    const extraBranches = configSchema.definitions?.AutocertExtra?.anyOf ?? []
    const extraProviders = extraBranches
      .map((branch) => branch?.properties?.provider?.const)
      .filter((provider): provider is string => typeof provider === 'string')

    expect(extraProviders.toSorted()).toEqual(providers.toSorted())
  })

  test('concrete DNS providers expose expected credential, nested, array, and boolean options', () => {
    const spaceship = getAutocertProviderBranch(autocertSchema, 'spaceship')
    expect(Object.keys(spaceship?.properties?.options?.properties ?? {})).toEqual(
      expect.arrayContaining(['api_key', 'api_secret'])
    )

    const digitalocean = getAutocertProviderBranch(autocertSchema, 'digitalocean')
    const digitaloceanOptionKeys = Object.keys(digitalocean?.properties?.options?.properties ?? {})
    expect(digitaloceanOptionKeys).toContain('auth_token')
    expect(digitaloceanOptionKeys).not.toContain('api_key')

    const ovh = getAutocertProviderBranch(autocertSchema, 'ovh')
    const ovhOptions = ovh?.properties?.options?.properties
    expect(Object.keys(ovhOptions?.oauth2_config?.properties ?? {})).toEqual(
      expect.arrayContaining(['client_id', 'client_secret'])
    )
    expect(ovhOptions?.ttl).toBeDefined()
    expect(ovhOptions?.propagation_timeout).toBeDefined()

    const acmedns = getAutocertProviderBranch(autocertSchema, 'acmedns')
    const allowList = acmedns?.properties?.options?.properties?.allow_list
    expect(allowList?.type).toBe('array')
    expect(allowList?.items).toMatchObject({ type: 'string' })

    const azuredns = getAutocertProviderBranch(autocertSchema, 'azuredns')
    const privateZone = azuredns?.properties?.options?.properties?.private_zone
    expect(privateZone?.anyOf).toEqual(expect.arrayContaining([{ type: 'boolean' }]))
    expect(isToggleType(privateZone)).toBe(true)

    const local = getAutocertProviderBranch(autocertSchema, 'local')
    expect(local?.properties?.options).toBeUndefined()
    expect(local?.properties?.email).toBeUndefined()
  })

  test('switching providers preserves extra certificates and clears stale DNS options', () => {
    const initial = {
      provider: 'spaceship',
      email: 'admin@example.com',
      domains: ['example.com'],
      options: { api_key: 'test-key', api_secret: 'test-secret' },
      extra: [{ provider: 'local' }],
    }

    const switchedToDigitalOcean = switchAutocertProvider(initial, 'digitalocean')
    expect(switchedToDigitalOcean).toEqual({
      provider: 'digitalocean',
      email: 'admin@example.com',
      domains: ['example.com'],
      extra: [{ provider: 'local' }],
    })
    expect(switchedToDigitalOcean.options).toBeUndefined()

    const switchedToLocal = switchAutocertProvider(switchedToDigitalOcean, 'local')
    expect(switchedToLocal).toEqual({
      provider: 'local',
      extra: [{ provider: 'local' }],
    })
    expect(switchedToLocal.email).toBeUndefined()
    expect(switchedToLocal.options).toBeUndefined()
  })
})
