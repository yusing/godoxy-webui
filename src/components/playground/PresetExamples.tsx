import { useState } from 'react'
import { useI18n } from '@/components/i18n'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { examples } from './examples'
import { store } from './store'

export default function PresetExamples() {
  const { t } = useI18n()
  const [selectedExample, setSelectedExample] = useState<string>('')

  const loadExample = (exampleName: string) => {
    const example = examples.find(e => e.name === exampleName)
    if (!example) return

    store.rules.set(example.rules)
    store.mockRequest.set(example.mockRequest)
    if (example.mockResponse) {
      store.mockResponse.set(example.mockResponse)
    } else {
      store.mockResponse.reset()
    }

    setSelectedExample(exampleName)
  }

  return (
    <div className="flex items-center gap-2">
      <Select value={selectedExample} onValueChange={value => value && loadExample(value)}>
        <SelectTrigger className="w-[250px]">
          <SelectValue placeholder={t('i18n_playground.load_example_placeholder')} />
        </SelectTrigger>
        <SelectContent>
          {examples.map(example => (
            <SelectItem key={example.name} value={example.name}>
              {t(example.nameKey)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {selectedExample && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            setSelectedExample('')
            store.rules.set('')
            store.mockRequest.set({
              method: 'GET',
              path: '/',
              host: 'localhost',
              headers: {},
              query: {},
              cookies: [],
              body: '',
              remoteIP: '127.0.0.1',
            })
            store.mockResponse.set({
              statusCode: 200,
              headers: {},
              body: '',
            })
          }}
        >
          {t('i18n_common.clear')}
        </Button>
      )}
    </div>
  )
}
