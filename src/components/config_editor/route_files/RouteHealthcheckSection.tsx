import { Conditional, type FormStore } from 'juststore'
import { useMemo } from 'react'
import { StoreListInput } from '@/components/form/StoreListInput'
import { StoreFormCheckboxField } from '@/components/store/Checkbox'
import { StoreFormInputField } from '@/components/store/Input'
import { FieldGroup } from '@/components/ui/field'
import { useTranslation } from '@/i18n'
import type { Routes } from '@/types/godoxy'

type RouteHealthcheckSectionProps = {
  form: FormStore<Routes.Route>
}

export function RouteHealthcheckSection({ form }: RouteHealthcheckSectionProps) {
  const { t } = useTranslation()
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
      <StoreFormCheckboxField
        state={form.healthcheck.disable}
        title={t('config.routeFiles.fields.disable')}
      />
      <Conditional state={form.healthcheck.disable} on={disable => disable !== true}>
        <StoreFormInputField
          state={form.healthcheck.path}
          title={t('config.routeFiles.fields.path')}
          placeholder="/"
        />
        <StoreFormCheckboxField
          state={form.healthcheck.use_get}
          title={t('config.routeFiles.fields.useGet')}
        />
        <div className="flex gap-2">
          <StoreFormInputField
            state={form.healthcheck.interval}
            title={t('config.routeFiles.fields.interval')}
            placeholder="5s"
          />
          <StoreFormInputField
            state={form.healthcheck.timeout}
            title={t('config.routeFiles.fields.timeout')}
            placeholder="5s"
          />
          <StoreFormInputField
            type="number"
            state={form.healthcheck.retries}
            title={t('config.routeFiles.fields.retries')}
            placeholder="3"
          />
        </div>
      </Conditional>
      <StoreFormCheckboxField
        state={inheritSilence}
        title={t('config.routeFiles.fields.useDefaultSilenceWindows')}
        labelPlacement="right"
      />
      <Conditional state={inheritSilence} on={inherit => !inherit}>
        <StoreListInput
          label={t('config.routeFiles.fields.silenceWindows')}
          description={t('config.routeFiles.fields.silenceWindowsDesc')}
          placeholder="02:00-04:30"
          state={form.healthcheck.silence.ensureArray()}
        />
      </Conditional>
    </FieldGroup>
  )
}
