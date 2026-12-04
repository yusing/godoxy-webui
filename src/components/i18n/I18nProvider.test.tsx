import { expect, test } from 'bun:test'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { I18nProvider, getLocalePreference, useI18n } from '@/components/i18n'

function Probe() {
  const { locale, preference, t } = useI18n()
  return (
    <span data-locale={locale} data-preference={preference}>
      {t('i18n_login.submit')}
    </span>
  )
}

async function renderWithStored(stored: string | null) {
  if (stored === null) {
    localStorage.removeItem('godoxy.locale')
  } else {
    localStorage.setItem('godoxy.locale', stored)
  }
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  await act(async () => {
    root.render(
      <I18nProvider>
        <Probe />
      </I18nProvider>
    )
  })
  return { container, root }
}

test('the provider follows a stored locale without a switcher', async () => {
  const { container, root } = await renderWithStored('zh-TW')
  expect(container.textContent).toContain('登入')
  expect(container.querySelector('span')?.getAttribute('data-locale')).toBe('zh-TW')
  expect(container.querySelector('span')?.getAttribute('data-preference')).toBe('zh-TW')
  await act(async () => {
    root.unmount()
  })
  container.remove()
  localStorage.clear()
})

test('the provider falls back to the browser language for the system preference', async () => {
  const { container, root } = await renderWithStored('system')
  expect(container.querySelector('span')?.getAttribute('data-preference')).toBe('system')
  expect(container.querySelector('span')?.getAttribute('data-locale')).toBe('en-US')
  expect(container.textContent).toContain('Login')
  await act(async () => {
    root.unmount()
  })
  container.remove()
  localStorage.clear()
  expect(getLocalePreference()).toBe('system')
})
