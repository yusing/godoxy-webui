import { Plus } from 'lucide-react'
import { type FormStore, useForm } from 'juststore'
import { useState } from 'react'
import { translate, useI18n } from '@/components/i18n'
import { StoreFormInputField } from '@/components/store/Input'
import { StoreFormRadioField } from '@/components/store/Radio'
import type { FileType } from '@/lib/api'
import { Button } from '../ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover'
import { Separator } from '../ui/separator'
import { sectionsByFileType } from './sections'
import { configStore, confirmDiscardActiveConfigChanges } from './store'
import { fileTypeLabels } from './types'

type FormValues = {
  type: FileType
  filename: string
}

// Validation functions
function validateFilename(value: string | undefined, state: FormStore<FormValues>) {
  if (!value || value.trim().length === 0) {
    return translate('i18n_config.files_filename_empty')
  }

  const trimmedValue = value.trim()
  const fullFilename = `${trimmedValue}.yml`

  // Check for invalid characters
  if (!/^[a-zA-Z0-9\-_]+$/.test(trimmedValue)) {
    return translate('i18n_config.files_filename_invalid')
  }

  // Check if filename already exists for this type
  const existingFiles = configStore.files[state.type.value].value || []
  if (existingFiles.some(file => file.filename === fullFilename)) {
    return translate('i18n_config.files_filename_exists')
  }

  return undefined
}

export default function AddFilePopoverButton(props: React.ComponentProps<typeof Button>) {
  const [isOpen, setIsOpen] = useState(false)
  const { t } = useI18n()

  const form = useForm<FormValues>(
    {
      type: 'provider',
      filename: '',
    },
    {
      filename: {
        validate: validateFilename,
      },
    }
  )

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger render={<Button {...props} />}>
        <Plus />
      </PopoverTrigger>
      <PopoverContent>
        <form
          className="flex flex-col gap-2"
          onSubmit={form.handleSubmit(value => {
            if (
              addConfigFile(value, () =>
                window.confirm(t('i18n_config.files_discard_create'))
              )
            ) {
              setIsOpen(false)
            }
          })}
        >
          <StoreFormRadioField
            state={form.type}
            title={t('i18n_config.files_file_type')}
            options={Object.values(fileTypeLabels)
              .slice(1)
              .map(option => ({ ...option, label: t(option.label) }))} // exclude GoDoxy config type, config.yml is always created
            labelProps={{ className: 'text-xs' }}
          />
          <Separator />
          <StoreFormInputField
            autoFocus
            state={form.filename}
            title={t('i18n_config.files_file_name')}
            placeholder="my-provider"
            labelProps={{ className: 'text-xs' }}
            addons={[
              {
                align: 'inline-end',
                children: '.yml',
              },
            ]}
          />
          <button type="submit" className="hidden" />
        </form>
      </PopoverContent>
    </Popover>
  )
}

export function addConfigFile({ type, filename }: FormValues, confirmDiscard: () => boolean) {
  if (!confirmDiscardActiveConfigChanges(confirmDiscard)) {
    return false
  }

  const newFile = {
    type,
    filename: `${filename}.yml`,
    isNewFile: true,
  }
  configStore.files[type].sortedInsert((a, b) => a.filename.localeCompare(b.filename), newFile)

  const hasTypeChanged = configStore.activeFile.value?.type !== type
  configStore.activeFile.set(newFile)

  // if the type has changed, set the active section to the first section of the new type
  if (hasTypeChanged) {
    configStore.activeSection.set(sectionsByFileType[type].sections[0].id)
  }
  return true
}
