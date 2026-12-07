import Convert from 'ansi-to-html'
import type { GoDoxyError } from '@/lib/api-client'

export interface WithSubjectError {
  subjects: string[]
  err: GoDoxyErrorInput
}

export interface NestedGoDoxyError {
  err: string | WithSubjectError | null
  extras: GoDoxyErrorInput[]
}

export type GoDoxyErrorInput =
  | string
  | null
  | undefined
  | GoDoxyError
  | WithSubjectError
  | NestedGoDoxyError
  | Record<string, unknown>

export interface ErrorTreeNode {
  id: string
  subject?: string
  message?: string
  children: ErrorTreeNode[]
}

const ansiConverter = new Convert({
  escapeXML: true,
  newline: true,
})

export function renderAnsiToSafeHtml(text: string): string {
  return ansiConverter.toHtml(text)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function buildChainNode(
  subjects: string[],
  leaf: ErrorTreeNode[],
  idPrefix: string
): ErrorTreeNode[] {
  const cleanSubjects = subjects.map((s) => s.trim()).filter(Boolean)
  if (cleanSubjects.length === 0) {
    return leaf
  }

  // Collapse a single leaf message directly onto the subject chain ("a.b.c: message")
  const joined = cleanSubjects.join('.')
  if (leaf.length === 1 && !leaf[0]!.subject && leaf[0]!.children.length === 0) {
    return [
      {
        id: `${idPrefix}:chain`,
        subject: joined,
        message: leaf[0]!.message,
        children: [],
      },
    ]
  }

  return [
    {
      id: `${idPrefix}:chain`,
      subject: joined,
      children: leaf,
    },
  ]
}

export function buildErrorTree(input: GoDoxyErrorInput, idPrefix = 'err'): ErrorTreeNode[] {
  if (input === null || input === undefined) {
    return []
  }

  if (typeof input === 'string') {
    const trimmed = input.trim()
    if (!trimmed) return []
    return [{ id: `${idPrefix}:str`, message: trimmed, children: [] }]
  }

  if (Array.isArray(input)) {
    return input.flatMap((item, idx) => buildErrorTree(item as GoDoxyErrorInput, `${idPrefix}:arr${idx}`))
  }

  if (!isRecord(input)) {
    return [{ id: `${idPrefix}:raw`, message: String(input), children: [] }]
  }

  // Case 1: { subjects: string[], err: GoDoxyErrorInput }
  if (Array.isArray(input.subjects) && 'err' in input) {
    const subjects = input.subjects.map((s) => String(s))
    const inner = buildErrorTree(input.err as GoDoxyErrorInput, `${idPrefix}:sub`)
    return buildChainNode(subjects, inner, idPrefix)
  }

  // Case 2: { err: string | WithSubject | null, extras: GoDoxyErrorInput[] }
  if ('extras' in input && Array.isArray(input.extras)) {
    const nodes: ErrorTreeNode[] = []
    if ('err' in input && input.err !== null && input.err !== undefined) {
      nodes.push(...buildErrorTree(input.err as GoDoxyErrorInput, `${idPrefix}:main`))
    } else if (typeof input.message === 'string' && input.message.trim()) {
      nodes.push({
        id: `${idPrefix}:msg`,
        subject: typeof input.subject === 'string' ? input.subject : undefined,
        message: input.message.trim(),
        children: [],
      })
    }

    const extraChildren: ErrorTreeNode[] = []
    input.extras.forEach((extra, idx) => {
      extraChildren.push(...buildErrorTree(extra as GoDoxyErrorInput, `${idPrefix}:x${idx}`))
    })

    if (nodes.length === 1 && extraChildren.length > 0) {
      nodes[0] = {
        ...nodes[0]!,
        children: [...nodes[0]!.children, ...extraChildren],
      }
      return nodes
    }

    return [...nodes, ...extraChildren]
  }

  // Case 3: { subject?: string, message?: string, err?: unknown, error?: unknown }
  if (typeof input.error === 'string' || isRecord(input.error) || Array.isArray(input.error)) {
    return buildErrorTree(input.error as GoDoxyErrorInput, `${idPrefix}:wrapped`)
  }
  if ('err' in input && (isRecord(input.err) || Array.isArray(input.err))) {
    return buildErrorTree(input.err as GoDoxyErrorInput, `${idPrefix}:wrapped_err`)
  }

  const subject = typeof input.subject === 'string' && input.subject.trim() ? input.subject.trim() : undefined
  const message =
    typeof input.message === 'string' && input.message.trim()
      ? input.message.trim()
      : typeof input.err === 'string' && input.err.trim()
        ? input.err.trim()
        : undefined

  if (subject || message) {
    return [{ id: `${idPrefix}:obj`, subject, message, children: [] }]
  }

  // Case 4: Arbitrary key-value error map
  const entries = Object.entries(input)
  if (entries.length === 0) return []
  return entries.flatMap(([key, value], idx) => {
    const childNodes = buildErrorTree(value as GoDoxyErrorInput, `${idPrefix}:k${idx}`)
    return buildChainNode([key], childNodes, `${idPrefix}:k${idx}`)
  })
}

