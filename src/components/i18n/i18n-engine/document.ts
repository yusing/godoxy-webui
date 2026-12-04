/*
 * Comment preserving INI document model used by the i18n sorting and sync tooling.
 * Values are kept verbatim so rewriting a file never changes quoting or escapes.
 */

export type IniBodyLine =
  | { kind: 'comment'; text: string }
  | { kind: 'raw'; text: string }
  | { kind: 'entry'; key: string; raw: string }

export type IniBlock = {
  name: string
  /** Comment lines that sit directly above the section header. */
  leading: string[]
  lines: IniBodyLine[]
}

export type DocumentError = {
  line: number
  message: string
}

export type IniDocument = {
  preamble: string[]
  blocks: IniBlock[]
  errors: DocumentError[]
}

const SECTION_HEADER = /^\[([A-Za-z0-9_.-]+)\]$/
const ENTRY = /^([A-Za-z0-9_.-]+)[ \t]*=[ \t]?(.*)$/

function isComment(line: string): boolean {
  return line.startsWith(';') || line.startsWith('#')
}

export function readIniDocument(text: string, source: string): IniDocument {
  const preamble: string[] = []
  const blocks: IniBlock[] = []
  const errors: DocumentError[] = []
  const byName = new Map<string, IniBlock>()
  let current: IniBlock | null = null
  let pending: string[] = []

  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/)
  for (const [index, rawLine] of lines.entries()) {
    const lineNumber = index + 1
    const line = rawLine.trim()
    if (line.length === 0) {
      continue
    }
    if (isComment(line)) {
      if (current) {
        current.lines.push({ kind: 'comment', text: line })
      } else if (blocks.length === 0) {
        preamble.push(line)
      } else {
        pending.push(line)
      }
      continue
    }

    const header = SECTION_HEADER.exec(line)
    if (header) {
      const name = header[1] ?? ''
      const existing = byName.get(name)
      if (existing) {
        errors.push({ line: lineNumber, message: `duplicate section [${name}]` })
        current = existing
        continue
      }
      const block: IniBlock = { name, leading: pending, lines: [] }
      pending = []
      blocks.push(block)
      byName.set(name, block)
      current = block
      continue
    }

    if (line.startsWith('[')) {
      errors.push({ line: lineNumber, message: `invalid section header "${line}"` })
      if (current) {
        current.lines.push({ kind: 'raw', text: line })
      }
      continue
    }

    const entry = ENTRY.exec(line)
    if (!entry) {
      errors.push({ line: lineNumber, message: `missing "=" separator` })
      if (current) {
        current.lines.push({ kind: 'raw', text: line })
      }
      continue
    }

    if (!current) {
      errors.push({ line: lineNumber, message: 'entry declared before any section' })
      continue
    }

    const key = entry[1] ?? ''
    if (current.lines.some(item => item.kind === 'entry' && item.key === key)) {
      errors.push({ line: lineNumber, message: `duplicate key "${key}" in [${current.name}]` })
      continue
    }
    current.lines.push({ kind: 'entry', key, raw: entry[2] ?? '' })
  }

  if (pending.length > 0) {
    const last = blocks[blocks.length - 1]
    if (last) {
      for (const comment of pending) {
        last.lines.push({ kind: 'comment', text: comment })
      }
    } else {
      preamble.push(...pending)
    }
  }

  if (errors.length > 0) {
    errors.unshift({ line: 0, message: `${source}: invalid INI document` })
  }

  return { preamble, blocks, errors }
}

function compareName(a: string, b: string): number {
  if (a === b) return 0
  return a < b ? -1 : 1
}

function entryKeyOf(line: IniBodyLine): string {
  return line.kind === 'entry' ? line.key : ''
}

function sortBodyLines(lines: IniBodyLine[]): IniBodyLine[] {
  const units: { comments: string[]; line: IniBodyLine }[] = []
  let comments: string[] = []
  for (const line of lines) {
    if (line.kind === 'comment') {
      comments.push(line.text)
      continue
    }
    units.push({ comments, line })
    comments = []
  }
  const trailing = comments

  const entries = units
    .filter(unit => unit.line.kind === 'entry')
    .toSorted((a, b) => compareName(entryKeyOf(a.line), entryKeyOf(b.line)))
  const others = units.filter(unit => unit.line.kind !== 'entry')

  const out: IniBodyLine[] = []
  for (const unit of [...entries, ...others]) {
    for (const comment of unit.comments) {
      out.push({ kind: 'comment', text: comment })
    }
    out.push(unit.line)
  }
  for (const comment of trailing) {
    out.push({ kind: 'comment', text: comment })
  }
  return out
}

/** Sort sections by name with the meta section pinned first, and entries by key. */
export function sortIniDocument(document: IniDocument, metaSection = 'meta'): IniDocument {
  const meta = document.blocks.filter(block => block.name === metaSection)
  const rest = document.blocks
    .filter(block => block.name !== metaSection)
    .toSorted((a, b) => compareName(a.name, b.name))
  /* [meta] keeps its authored field order, every other section is sorted by key. */
  return {
    preamble: document.preamble,
    blocks: [
      ...meta.map(block => ({ ...block, lines: [...block.lines] })),
      ...rest.map(block => ({ ...block, lines: sortBodyLines(block.lines) })),
    ],
    errors: document.errors,
  }
}

export function writeIniDocument(document: IniDocument): string {
  const out: string[] = []
  if (document.preamble.length > 0) {
    out.push(...document.preamble)
  }
  for (const block of document.blocks) {
    if (out.length > 0) {
      out.push('')
    }
    out.push(...block.leading)
    out.push(`[${block.name}]`)
    for (const line of block.lines) {
      if (line.kind === 'entry') {
        out.push(`${line.key}=${line.raw}`)
      } else {
        out.push(line.text)
      }
    }
  }
  return `${out.join('\n')}\n`
}

export function documentEntries(document: IniDocument): Map<string, string> {
  const entries = new Map<string, string>()
  for (const block of document.blocks) {
    for (const line of block.lines) {
      if (line.kind === 'entry') {
        entries.set(`${block.name}.${line.key}`, line.raw)
      }
    }
  }
  return entries
}

export function addEntry(
  document: IniDocument,
  section: string,
  key: string,
  raw: string
): IniDocument {
  const blocks = document.blocks.map(block => ({ ...block, lines: [...block.lines] }))
  const existing = blocks.find(block => block.name === section)
  const line: IniBodyLine = { kind: 'entry', key, raw }
  if (existing) {
    existing.lines.push(line)
  } else {
    blocks.push({ name: section, leading: [], lines: [line] })
  }
  return { ...document, blocks }
}
