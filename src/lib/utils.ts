import { twMerge } from 'tailwind-merge'

export type ClassValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | ClassValue[]
  | Record<string, boolean | null | undefined>

function appendClass(value: ClassValue, out: string[]): void {
  if (!value) return
  if (typeof value === 'string' || typeof value === 'number') {
    const trimmed = String(value).trim()
    if (trimmed) out.push(trimmed)
    return
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      appendClass(item, out)
    }
    return
  }
  if (typeof value === 'object') {
    for (const [key, active] of Object.entries(value)) {
      if (active) out.push(key)
    }
  }
}

export function cn(...inputs: ClassValue[]): string {
  const out: string[] = []
  for (const input of inputs) {
    appendClass(input, out)
  }
  return twMerge(out.join(' '))
}

