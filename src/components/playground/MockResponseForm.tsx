import { json } from '@codemirror/lang-json'
import { RenderWithUpdate } from 'juststore'
import { MapInput } from '@/components/form/MapInput'
import { StoreInputField } from '@/components/store/Input'
import { useTranslation } from '@/i18n'
import { FieldGroup, FieldLegend, FieldSet } from '../ui/field'
import { StoreCodeMirrorField } from '../ui/store/CodeMirror'
import { store } from './store'

// Convert Record<string, string[]> to Record<string, string> for UI
const toSimpleRecord = (record: Record<string, string[]>): Record<string, string> => {
  if (!record) return {}
  return Object.fromEntries(Object.entries(record).map(([k, v]) => [k, v[0] || '']))
}

// Convert Record<string, string> to Record<string, string[]> for API
const toArrayRecord = (record: Record<string, string>): Record<string, string[]> => {
  if (!record) return {}
  return Object.fromEntries(Object.entries(record).map(([k, v]) => [k, [v]]))
}

export default function MockResponseForm() {
  const { t } = useTranslation()
  return (
    <FieldSet>
      <FieldLegend>{t('playground.response.title')}</FieldLegend>
      <FieldGroup>
        <StoreInputField
          state={store.mockResponse.statusCode}
          title={t('playground.results.statusCode')}
          type="number"
          placeholder="200"
        />

        <RenderWithUpdate state={store.mockResponse.headers}>
          {(value, update) => (
            <MapInput
              label={t('playground.response.headers')}
              card={false}
              placeholder={{
                key: t('playground.response.headerName'),
                value: t('playground.response.headerValue'),
              }}
              value={toSimpleRecord(value)}
              onChange={v => update(toArrayRecord(v))}
            />
          )}
        </RenderWithUpdate>

        <StoreCodeMirrorField
          className="border rounded-md"
          readOnly={false}
          state={store.mockResponse.body}
          title={t('playground.results.body')}
          language="json"
          extensions={[json()]}
        />
      </FieldGroup>
    </FieldSet>
  )
}
