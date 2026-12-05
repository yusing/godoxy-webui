import type { FormStore } from 'juststore'
import { StoreFormInputField } from '@/components/store/Input'
import { StoreFormTextAreaField } from '@/components/store/TextArea'
import { FieldGroup } from '@/components/ui/field'
import { useTranslation } from '@/i18n'
import type { Route as RouteResponse } from '@/lib/api'
import type { Routes } from '@/types/godoxy'
import { commaSeparatedToArray } from './utils'

type RouteProxmoxSectionProps = {
  form: FormStore<Routes.ReverseProxyRoute>
  details?: RouteResponse
}

export function RouteProxmoxSection({ form, details }: RouteProxmoxSectionProps) {
  const { t } = useTranslation()
  return (
    <FieldGroup className="gap-4">
      <div className="flex gap-2">
        <StoreFormInputField
          state={form.proxmox.node}
          title={t('config.routeFiles.fields.node')}
          placeholder={details?.proxmox?.node ?? 'pve'}
        />
        <StoreFormInputField
          state={form.proxmox.vmid}
          title={t('config.routeFiles.fields.vmid')}
          placeholder={details?.proxmox?.vmid?.toString() ?? '119'}
          type="number"
        />
      </div>
      <StoreFormInputField
        state={form.proxmox.services.derived({
          from: v => v?.join(',') ?? '',
          to: commaSeparatedToArray,
        })}
        title={t('config.routeFiles.fields.services')}
        placeholder="nginx"
        description={t('config.routeFiles.fields.servicesDesc')}
      />
      <StoreFormTextAreaField
        state={form.proxmox.files.derived({
          from: v => v?.join('\n') ?? '',
          to: v => (v ? v.split('\n') : []),
        })}
        title={t('config.routeFiles.fields.logFiles')}
        placeholder="/var/log/nginx/access.log"
        description={t('config.routeFiles.fields.logFilesDesc')}
      />
    </FieldGroup>
  )
}
