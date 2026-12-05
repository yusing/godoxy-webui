import { Conditional, type FormStore } from 'juststore'
import { StoreFormCheckboxField } from '@/components/store/Checkbox'
import { StoreFormInputField } from '@/components/store/Input'
import { Trans, useTranslation } from '@/i18n'
import type { Routes } from '@/types/godoxy'

type RouteFileServerSectionProps = {
  form: FormStore<Routes.FileServerRoute>
}

export function RouteFileServerSection({ form }: RouteFileServerSectionProps) {
  const { t } = useTranslation()
  return (
    <>
      <StoreFormInputField
        state={form.root}
        title={t('config.routeFiles.fields.root')}
        placeholder="/path/to/files"
        required
      />
      <StoreFormCheckboxField
        state={form.spa}
        title={t('config.routeFiles.fields.spa')}
        description={
          <span>
            <Trans
              i18nKey="config.routeFiles.fields.spaDesc"
              components={[<code key="try_files" className="font-mono font-medium" />]}
            />
          </span>
        }
      />
      <Conditional state={form.spa} on={spa => spa === true}>
        <StoreFormInputField
          state={form.index}
          title={t('config.routeFiles.fields.index')}
          placeholder="/index.html"
        />
      </Conditional>
    </>
  )
}
