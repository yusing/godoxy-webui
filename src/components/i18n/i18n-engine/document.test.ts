import { describe, expect, test } from 'bun:test'
import { documentEntries, readIniDocument, sortIniDocument, writeIniDocument } from './document'

const SAMPLE = `; file header
[meta]
id=zh-CN
name=中文
for="GODOXY_VERSION"

[common]
save=保存
cancel=取消

[app]
loading=加载中
`

describe('readIniDocument', () => {
  test('keeps the preamble, block order and values verbatim', () => {
    const document = readIniDocument(SAMPLE, 'sample.ini')
    expect(document.errors).toEqual([])
    expect(document.preamble).toEqual(['; file header'])
    expect(document.blocks.map(block => block.name)).toEqual(['meta', 'common', 'app'])
    expect(documentEntries(document).get('common.save')).toBe('保存')
    expect(documentEntries(document).get('meta.for')).toBe('"GODOXY_VERSION"')
  })

  test('reports duplicate keys, duplicate sections and broken lines', () => {
    const duplicateKey = readIniDocument('[a]\nk=1\nk=2\n', 'a.ini')
    expect(duplicateKey.errors.some(item => item.message.includes('duplicate key'))).toBe(true)

    const duplicateSection = readIniDocument('[a]\nk=1\n[a]\nj=2\n', 'a.ini')
    expect(duplicateSection.errors.some(item => item.message.includes('duplicate section'))).toBe(
      true
    )

    const broken = readIniDocument('[a]\nno separator\n', 'a.ini')
    expect(broken.errors.some(item => item.message.includes('missing "="'))).toBe(true)
  })

  test('ignores blank lines and keeps comments attached to the next entry', () => {
    const document = readIniDocument('[a]\n\n; note\nk=1\n', 'a.ini')
    expect(document.blocks[0]?.lines).toEqual([
      { kind: 'comment', text: '; note' },
      { kind: 'entry', key: 'k', raw: '1' },
    ])
  })
})

describe('sortIniDocument', () => {
  test('pins the meta section, sorts the rest and keeps meta field order', () => {
    const document = sortIniDocument(readIniDocument(SAMPLE, 'sample.ini'))
    expect(document.blocks.map(block => block.name)).toEqual(['meta', 'app', 'common'])
    expect(documentEntries(document).has('meta.id')).toBe(true)
    const metaKeys = document.blocks[0]?.lines
      .filter(line => line.kind === 'entry')
      .map(line => (line as { key: string }).key)
    expect(metaKeys).toEqual(['id', 'name', 'for'])
  })

  test('sorts entries and keeps their comments', () => {
    const source = '[a]\nsave=1\n; about cancel\ncancel=2\n'
    const document = sortIniDocument(readIniDocument(source, 'a.ini'))
    expect(document.blocks[0]?.lines).toEqual([
      { kind: 'comment', text: '; about cancel' },
      { kind: 'entry', key: 'cancel', raw: '2' },
      { kind: 'entry', key: 'save', raw: '1' },
    ])
  })

  test('is idempotent and round-trips through the writer', () => {
    const once = sortIniDocument(readIniDocument(SAMPLE, 'sample.ini'))
    const text = writeIniDocument(once)
    const twice = sortIniDocument(readIniDocument(text, 'sample.ini'))
    expect(writeIniDocument(twice)).toBe(text)
    expect(text.endsWith('\n')).toBe(true)
    expect(text.endsWith('\n\n')).toBe(false)
    expect(text).toContain('[meta]\nid=zh-CN')
  })
})
