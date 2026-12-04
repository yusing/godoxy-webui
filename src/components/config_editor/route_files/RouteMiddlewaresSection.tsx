import type { FormState } from 'juststore'
import { useCallback, useMemo } from 'react'
import { useI18n } from '@/components/i18n'
import { NamedListInput } from '@/components/form/NamedListInput'
import type { MiddlewareCompose, Middlewares } from '@/types/godoxy'
import { MiddlewareComposeSchema } from '@/types/godoxy'
import { middlewareUseToSnakeCase } from '../middleware_compose/utils'

type RouteMiddlewaresSectionProps = {
  state: FormState<Middlewares.MiddlewaresMap | undefined>
}

export function RouteMiddlewaresSection({ state }: RouteMiddlewaresSectionProps) {
  const { t } = useI18n()
  const [value, setValue] = state.useState()

  const workingValue: MiddlewareCompose.EntrypointMiddlewares = useMemo(() => {
    if (!value) return []
    return Object.entries(value).map(([k, v]) => ({
      use: middlewareUseToSnakeCase(k),
      ...v,
    }))
  }, [value])

  const onChangeMiddleware = useCallback(
    (data: MiddlewareCompose.EntrypointMiddlewares) => {
      setValue(
        data.reduce((acc, { use, ...rest }) => {
          // @ts-expect-error intended
          acc[use] = rest
          return acc
        }, {} as Middlewares.MiddlewaresMap)
      )
    },
    [setValue]
  )

  return (
    <NamedListInput
      label=""
      card={false}
      grid={false}
      addButtonLabel={t('i18n_config.route_add_middleware')}
      nameField="use"
      keyField="use"
      schema={MiddlewareComposeSchema.definitions.MiddlewareComposeItem}
      value={workingValue}
      onChange={onChangeMiddleware}
    />
  )
}
