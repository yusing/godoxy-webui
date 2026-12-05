import { type ObjectState, Render, useForm } from 'juststore'
import { useCallback } from 'react'
import { toast } from 'sonner'
import { StoreFormInputField } from '@/components/store/Input'
import { useTranslation } from '@/i18n'
import type { HomepageItem } from '@/lib/api'
import { api } from '@/lib/api-client'
import { toastError } from '@/lib/toast'
import { AppIcon } from '../AppIcon'
import IconSearchField, { isIconURL } from '../IconSearchField'
import { Button } from '../ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogTitle,
} from '../ui/dialog'
import { Field, FieldLabel } from '../ui/field'
import { store } from './store'

export default function AppEditDialog() {
  const app = store.editingApp.use()
  return (
    app && (
      <AppEditDialog_
        state={store.homepageCategories.at(app.categoryIndex).items.at(app.itemIndex)}
      />
    )
  )
}

function AppEditDialog_({ state }: { state: ObjectState<HomepageItem> }) {
  const { t } = useTranslation()
  const app = state.use()
  const icon = state.icon.useCompute(_icon => {
    if (_icon) return _icon
    return (app.name || app.alias)
      .split('.')[0]!
      .toLowerCase()
      .replaceAll(' ', '-')
      .replaceAll('_', '-')
  })

  const form = useForm<HomepageItem>({
    ...app,
    name: app.name || app.alias,
    icon,
  })

  const onSubmit = useCallback(
    async (value: HomepageItem) => {
      const newItem: HomepageItem = { ...value }
      if (!isIconURL(newItem.icon)) {
        if (isIconURL(app.icon)) {
          newItem.icon = app.icon
        } else {
          delete (newItem as { icon?: string }).icon
        }
      }

      await api.homepage
        .setItem({ which: newItem.alias, value: newItem })
        .then(
          async () => await api.homepage.setItemVisible({ which: [newItem.alias], value: true })
        )
        .then(() => {
          state.set(newItem)
          store.editingApp.reset()
          toast.success(t('home.editDialog.savedSuccess'))
        })
        .catch(toastError)
    },
    [app.icon, state, t]
  )

  return (
    <Dialog open onOpenChange={open => !open && store.editingApp.reset()}>
      <DialogOverlay className="backdrop-blur-xs" />
      <DialogContent className="min-w-[40vw] overflow-x-hidden">
        <DialogHeader>
          <DialogTitle>{t('home.editDialog.title')}</DialogTitle>
          <DialogDescription>{t('home.editDialog.description')}</DialogDescription>
        </DialogHeader>
        <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4 py-2">
          <div className="flex items-start gap-4">
            <div className="hidden sm:flex h-full items-center shrink-0 border-2 p-2 rounded-xl">
              <Render state={form.icon}>
                {_icon => <AppIcon size={36} alias={app.alias} url={_icon} />}
              </Render>
            </div>
            <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <StoreFormInputField state={form.name} title={t('home.editDialog.appName')} />
              <StoreFormInputField state={form.category} title={t('home.editDialog.category')} />
            </div>
          </div>
          <StoreFormInputField
            state={form.description}
            title={t('home.editDialog.descriptionField')}
          />
          <Field>
            <FieldLabel>{t('home.editDialog.icon')}</FieldLabel>
            <IconSearchField state={form.icon} />
          </Field>
          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline" />}>
              {t('common.cancel')}
            </DialogClose>
            <Button type="submit">{t('common.save')}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
