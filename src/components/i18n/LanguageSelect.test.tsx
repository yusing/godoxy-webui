import { expect, test } from 'bun:test'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { I18nProvider, SYSTEM_PREFERENCE, setLocale } from '@/components/i18n'
import LanguageSelect from './LanguageSelect'

test('language switcher shows the preference and follows changes', async () => {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)

  await act(async () => {
    root.render(
      <I18nProvider>
        <LanguageSelect />
      </I18nProvider>
    )
  })
  expect(container.textContent).toContain('Follow system')

  await act(async () => {
    setLocale('zh-CN')
  })
  expect(container.textContent).toContain('简体中文')

  await act(async () => {
    setLocale('zh-TW')
  })
  expect(container.textContent).toContain('繁體中文')

  await act(async () => {
    setLocale(SYSTEM_PREFERENCE)
  })
  expect(container.textContent).toContain('Follow system')

  await act(async () => {
    root.unmount()
  })
  container.remove()
  localStorage.clear()
})
