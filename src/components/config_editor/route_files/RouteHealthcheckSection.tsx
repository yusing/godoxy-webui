import { Conditional, type FormStore } from 'juststore'
import { useMemo } from 'react'
import { useI18n } from '@/components/i18n'
import { StoreListInput } from '@/components/form/StoreListInput'
import { StoreFormCheckboxField } from '@/components/store/Checkbox'
import { StoreFormInputField } from '@/components/store/Input'
import { FieldGroup } from '@/components/ui/field'
import type { Routes } from '@/types/godoxy'

type RouteHealthcheckSectionProps = {
  form: FormStore<Routes.Route>
}

export function RouteHealthcheckSection({ form }: RouteHealthcheckSectionProps) {
  const { t } = useI18n()
  const inheritSilence = useMemo(
    () =>
      form.healthcheck.silence.derived({
        from: windows => windows === undefined,
        to: inherit => (inherit ? undefined : []),
      }),
    [form]
  )

  return (
    <FieldGroup className="gap-4">
      <StoreFormCheckboxField state={form.healthcheck.disable} title={t('i18n_common.disable')} />
      <Conditional state={form.healthcheck.disable} on={disable => disable !== true}>
        <StoreFormInputField
          state={form.healthcheck.path}
          title={t('i18n_config.route_field_path')}
          placeholder="/"
        />
        <StoreFormCheckboxField
          state={form.healthcheck.use_get}
          title={t('i18n_config.route_field_use_get')}
        />
        <div className="flex gap-2">
          <StoreFormInputField
            state={form.healthcheck.interval}
            title={t('i18n_config.route_field_interval')}
            placeholder="5s"
          />
          <StoreFormInputField
            state={form.healthcheck.timeout}
            title={t('i18n_config.route_field_timeout')}
            placeholder="5s"
          />
          <StoreFormInputField
            type="number"
            state={form.healthcheck.retries}
            title={t('i18n_config.route_field_retries')}
            placeholder="3"
          />
        </div>
      </Conditional>
      <StoreFormCheckboxField
        state={inheritSilence}
        title={t('i18n_config.route_field_use_default_silence')}
        labelPlacement="right"
      />
      <Conditional state={inheritSilence} on={inherit => !inherit}>
        <StoreListInput
          label={t('i18n_config.route_field_silence_windows')}
          description={t('i18n_config.route_field_silence_windows_description')}
          placeholder="02:00-04:30"
          state={form.healthcheck.silence.ensureArray()}
        />
      </Conditional>
    </FieldGroup>
  )
}
