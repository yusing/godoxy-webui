import { json } from '@codemirror/lang-json'
import { RenderWithUpdate } from 'juststore'
import { MapInput } from '@/components/form/MapInput'
import { useI18n } from '@/components/i18n'
import { StoreInputField } from '@/components/store/Input'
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
  const { t } = useI18n()
  return (
    <FieldSet>
      <FieldLegend>{t('i18n_playground.mock_response')}</FieldLegend>
      <FieldGroup>
        <StoreInputField state={store.mockResponse.statusCode} type="number" placeholder="200" />

        <RenderWithUpdate state={store.mockResponse.headers}>
          {(value, update) => (
            <MapInput
              label={t('i18n_playground.headers')}
              card={false}
              placeholder={{
                key: t('i18n_playground.header_name'),
                value: t('i18n_playground.header_value'),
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
          language="json"
          extensions={[json()]}
        />
      </FieldGroup>
    </FieldSet>
  )
}
