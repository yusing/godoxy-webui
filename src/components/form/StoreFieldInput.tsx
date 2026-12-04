import {
  type FieldPath,
  type FieldValues,
  type ObjectState,
  RenderWithUpdate,
  type State,
} from 'juststore'
import { useEffect, useId, useMemo } from 'react'
import { FieldValueSlot } from '@/components/form/delete-button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/i18n'
import {
  getAllowedValues,
  getDefaultValue,
  getInputType,
  getRequired,
  getTitle,
  isInputType,
  isToggleType,
  type JSONSchema,
} from '@/types/schema'
import { Label } from '../ui/label'
import { isNullishOrEmptyFieldValue, stringify } from './utils'

type StoreFieldInputProps<T extends FieldValues> = {
  state: ObjectState<T>
  fieldKey: FieldPath<T>
  label?: string
  schema: JSONSchema | undefined
  placeholder?: { key?: string; value?: string }
  allowKeyChange: boolean
  allowDelete: boolean
  deleteType?: 'delete' | 'reset'
  /** Grid form section: icon remove, show on row hover. */
  grid?: boolean
  readonly?: boolean
  onKeyChange?: (newKey: string) => void
}

function childWithDefault<T>(child: State<T>, vSchema: JSONSchema | undefined) {
  const defaultValue = getDefaultValue(vSchema)
  if (defaultValue === undefined) return child
  return child.withDefault(defaultValue as NonNullable<T>)
}

export function StoreFieldInput<T extends FieldValues>({
  state,
  fieldKey,
  label,
  schema,
  placeholder,
  allowKeyChange = true,
  allowDelete = true,
  deleteType = 'delete',
  grid = false,
  readonly = false,
  onKeyChange,
}: Readonly<StoreFieldInputProps<T>>) {
  'use memo'
  const { t, i18n: activeI18n } = useTranslation()
  const activeLanguage = activeI18n.language
  const vSchema = schema?.properties?.[fieldKey]
  const child = childWithDefault(state[fieldKey], vSchema)

  const allowedValues = useMemo(
    () => getAllowedValues(schema, fieldKey)?.filter(e => e !== ''),
    [schema, fieldKey]
  )
  const required = useMemo(() => getRequired(schema).includes(fieldKey), [schema, fieldKey])

  const title = label ?? getTitle(schema, fieldKey, activeLanguage)
  const checkboxId = useId()

  useEffect(() => {
    if (vSchema?.const === undefined) return
    if (child.value === vSchema.const) return
    child.set(vSchema.const as T[typeof fieldKey])
  }, [child, vSchema?.const])

  if (vSchema?.const !== undefined && !allowKeyChange && (required || !allowDelete)) return null

  const canAct = allowDelete && !required && !readonly
  const showDelete = canAct && deleteType === 'delete'
  const showReset = canAct && deleteType === 'reset' && !isNullishOrEmptyFieldValue(child.value)

  return (
    <div
      className={cn(schema?.properties && !(fieldKey in schema.properties) && 'text-destructive')}
    >
      <div className="flex w-full items-center gap-2">
        {allowKeyChange ? (
          <div className="max-w-55 w-full @container">
            <Input
              readOnly={readonly}
              value={fieldKey}
              placeholder={placeholder?.key ?? t('common.key')}
              onChange={({ target: { value } }) => {
                state.rename(fieldKey, value)
                onKeyChange?.(value)
              }}
              className="text-xs"
            />
          </div>
        ) : (
          <div className="min-w-37.5 select-none max-w-min">
            <div className="flex items-center gap-2">
              <Label
                className="block capitalize"
                htmlFor={isToggleType(vSchema) ? checkboxId : undefined}
              >
                {title ?? fieldKey}
                {required && <span className="text-destructive text-xs ml-1">*</span>}
              </Label>
            </div>
            <code className="text-xs text-muted-foreground">{fieldKey}</code>
          </div>
        )}

        <FieldValueSlot
          grid={grid}
          showDelete={showDelete}
          showReset={showReset}
          onRemove={child.reset}
          onReset={child.reset}
        >
          {isToggleType(vSchema) ? (
            <div className="w-full flex items-center">
              <RenderWithUpdate state={child}>
                {(value, update) => (
                  <Checkbox
                    id={checkboxId}
                    aria-label={title ?? fieldKey}
                    readOnly={readonly}
                    disabled={readonly}
                    checked={value === true || value === 'true'}
                    onCheckedChange={checked => update(Boolean(checked) as T[typeof fieldKey])}
                  />
                )}
              </RenderWithUpdate>
            </div>
          ) : allowedValues && allowedValues.length > 1 ? (
            <RenderWithUpdate state={child}>
              {(value, update) => (
                <Select
                  readOnly={readonly}
                  value={stringify(value) ?? ''}
                  onValueChange={v => update(v as T[typeof fieldKey])}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder={placeholder?.value ?? t('common.value')} />
                  </SelectTrigger>
                  <SelectContent>
                    {allowedValues.map(item => (
                      <SelectItem value={stringify(item)} key={stringify(item)}>
                        {item}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </RenderWithUpdate>
          ) : isInputType(vSchema) ? (
            <RenderWithUpdate state={child}>
              {(value, update) => (
                <Input
                  readOnly={readonly}
                  value={stringify(value) ?? ''}
                  type={getInputType(vSchema?.type)}
                  placeholder={placeholder?.value ?? t('common.value')}
                  onChange={({ target }) => update(target.value as T[typeof fieldKey])}
                />
              )}
            </RenderWithUpdate>
          ) : null}
        </FieldValueSlot>
      </div>
    </div>
  )
}
