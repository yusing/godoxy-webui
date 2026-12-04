import { expect, test } from 'bun:test'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { I18nProvider, setLocale } from '@/components/i18n'
import HealthBadge from '@/components/home/HealthBadge'

async function renderBadge(status: 'healthy' | 'unhealthy' | 'napping') {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  await act(async () => {
    root.render(
      <I18nProvider>
        <HealthBadge status={status} />
      </I18nProvider>
    )
  })
  return { container, root }
}

test('a page component renders translated labels', async () => {
  await act(async () => {
    setLocale('zh-CN')
  })

  const healthy = await renderBadge('healthy')
  expect(healthy.container.textContent).toContain('健康')

  const unhealthy = await renderBadge('unhealthy')
  expect(unhealthy.container.textContent).toContain('不健康')

  const napping = await renderBadge('napping')
  expect(napping.container.textContent).toContain('休眠中')

  await act(async () => {
    setLocale('zh-TW')
  })
  const tw = await renderBadge('unhealthy')
  expect(tw.container.textContent).toContain('不健康')

  for (const { container, root } of [healthy, unhealthy, napping, tw]) {
    await act(async () => {
      root.unmount()
    })
    container.remove()
  }
  await act(async () => {
    setLocale('en-US')
  })
})
