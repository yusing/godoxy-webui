import { json } from '@codemirror/lang-json'
import { RenderWithUpdate } from 'juststore'
import { MapInput } from '@/components/form/MapInput'
import { StoreInputField } from '@/components/store/Input'
import { StoreSelectField } from '@/components/store/Select'
import { useTranslation } from '@/i18n'
import type { MockCookie } from '@/lib/api'
import { HTTP_METHODS } from '@/types/godoxy/types'
import { FieldGroup, FieldLegend, FieldSet } from '../ui/field'
import { StoreCodeMirrorField } from '../ui/store/CodeMirror'
import { store } from './store'

// Convert Record<string, string[]> to Record<string, string> for UI
const toSimpleRecord = (record: Record<string, string[]>): Record<string, string> => {
  return Object.fromEntries(Object.entries(record).map(([k, v]) => [k, v[0] || '']))
}

// Convert Record<string, string> to Record<string, string[]> for API
const toArrayRecord = (record: Record<string, string>): Record<string, string[]> => {
  return Object.fromEntries(Object.entries(record).map(([k, v]) => [k, [v]]))
}

const toSimpleCookies = (cookies: MockCookie[]): Record<string, string> => {
  return Object.fromEntries(cookies.map(cookie => [cookie.name, cookie.value]))
}

const toArrayCookies = (cookies: Record<string, string>): MockCookie[] => {
  return Object.entries(cookies).map(([name, value]) => ({ name, value }))
}

export default function MockRequestForm() {
  const { t } = useTranslation()
  return (
    <FieldSet>
      <FieldLegend>{t('playground.request.title')}</FieldLegend>
      <FieldGroup>
        <div className="grid grid-cols-2 gap-4">
          <StoreSelectField
            state={store.mockRequest.method}
            title={t('playground.results.method')}
            options={HTTP_METHODS}
          />
          <StoreInputField state={store.mockRequest.path} title={t('playground.results.path')} />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <StoreInputField state={store.mockRequest.host} title={t('playground.results.host')} />
          <StoreInputField
            state={store.mockRequest.remoteIP}
            title={t('playground.request.remoteIp')}
          />
        </div>

        <RenderWithUpdate state={store.mockRequest.headers}>
          {(value, update) => (
            <MapInput
              label={t('playground.request.headers')}
              card={false}
              placeholder={{
                key: t('playground.request.headerName'),
                value: t('playground.request.headerValue'),
              }}
              value={toSimpleRecord(value)}
              onChange={v => update(toArrayRecord(v))}
            />
          )}
        </RenderWithUpdate>

        <RenderWithUpdate state={store.mockRequest.query}>
          {(value, update) => (
            <MapInput
              label={t('playground.request.queryParams')}
              card={false}
              placeholder={{
                key: t('playground.request.paramName'),
                value: t('playground.request.paramValue'),
              }}
              value={toSimpleRecord(value)}
              onChange={v => update(toArrayRecord(v))}
            />
          )}
        </RenderWithUpdate>

        <RenderWithUpdate state={store.mockRequest.cookies}>
          {(value, update) => (
            <MapInput
              label={t('playground.request.cookies')}
              card={false}
              placeholder={{
                key: t('playground.request.cookieName'),
                value: t('playground.request.cookieValue'),
              }}
              value={toSimpleCookies(value)}
              onChange={v => update(toArrayCookies(v))}
            />
          )}
        </RenderWithUpdate>

        <StoreCodeMirrorField
          className="border rounded-md"
          readOnly={false}
          state={store.mockRequest.body}
          title={t('playground.results.body')}
          language="json"
          extensions={[json()]}
        />
      </FieldGroup>
    </FieldSet>
  )
}
