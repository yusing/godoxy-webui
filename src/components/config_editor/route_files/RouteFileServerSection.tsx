import { Conditional, type FormStore } from 'juststore'
import { useI18n } from '@/components/i18n'
import { StoreFormCheckboxField } from '@/components/store/Checkbox'
import { StoreFormInputField } from '@/components/store/Input'
import type { Routes } from '@/types/godoxy'

type RouteFileServerSectionProps = {
  form: FormStore<Routes.FileServerRoute>
}

export function RouteFileServerSection({ form }: RouteFileServerSectionProps) {
  const { t } = useI18n()

  return (
    <>
      <StoreFormInputField
        state={form.root}
        title={t('i18n_config.route_field_root')}
        placeholder="/path/to/files"
        required
      />
      <StoreFormCheckboxField
        state={form.spa}
        title="SPA"
        description={
          <span>
            {t('i18n_config.route_spa_description_prefix')}{' '}
            <code className="font-mono font-medium">try_files</code>{' '}
            {t('i18n_config.route_spa_description_suffix')}
          </span>
        }
      />
      <Conditional state={form.spa} on={spa => spa === true}>
        <StoreFormInputField
          state={form.index}
          title={t('i18n_config.route_field_index')}
          placeholder="/index.html"
        />
      </Conditional>
    </>
  )
}
