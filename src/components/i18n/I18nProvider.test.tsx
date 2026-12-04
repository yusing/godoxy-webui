import { expect, test } from 'bun:test'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { I18nProvider, useI18n } from '@/components/i18n'

function Probe() {
  const { locale, t } = useI18n()
  return <span data-locale={locale}>{t('i18n_login.submit')}</span>
}

test('the provider follows the stored locale without a switcher', async () => {
  localStorage.setItem('godoxy.locale', 'zh-TW')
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

  expect(container.textContent).toContain('登入')
  expect(container.querySelector('span')?.getAttribute('data-locale')).toBe('zh-TW')

  await act(async () => {
    root.unmount()
  })
  container.remove()
  localStorage.clear()
})
