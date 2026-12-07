import { describe, expect, test } from 'bun:test'
import { cn } from './utils'

describe('cn', () => {
  test('merges conflicting Tailwind utility classes cleanly', () => {
    expect(cn('inline-flex items-center', 'hidden sm:inline-flex')).toBe(
      'items-center hidden sm:inline-flex'
    )
    expect(cn('p-4', 'flex flex-col gap-2.5 p-3')).toBe('flex flex-col gap-2.5 p-3')
    expect(cn('h-9 px-3', 'h-8 px-2')).toBe('h-8 px-2')
  })

  test('ignores falsy and conditional classes', () => {
    expect(cn('a', false && 'b', null, undefined, { c: true, d: false })).toBe('a c')
  })
})
