import type { FormStore } from 'juststore'
import { useI18n } from '@/components/i18n'
import { StoreFormInputField } from '@/components/store/Input'
import { StoreFormTextAreaField } from '@/components/store/TextArea'
import { FieldGroup } from '@/components/ui/field'
import type { Route as RouteResponse } from '@/lib/api'
import type { Routes } from '@/types/godoxy'
import { commaSeparatedToArray } from './utils'

type RouteProxmoxSectionProps = {
  form: FormStore<Routes.ReverseProxyRoute>
  details?: RouteResponse
}

export function RouteProxmoxSection({ form, details }: RouteProxmoxSectionProps) {
  const { t } = useI18n()

  return (
    <FieldGroup className="gap-4">
      <div className="flex gap-2">
        <StoreFormInputField
          state={form.proxmox.node}
          title={t('i18n_config.route_field_node')}
          placeholder={details?.proxmox?.node ?? 'pve'}
        />
        <StoreFormInputField
          state={form.proxmox.vmid}
          title="VMID"
          placeholder={details?.proxmox?.vmid?.toString() ?? '119'}
          type="number"
        />
      </div>
      <StoreFormInputField
        state={form.proxmox.services.derived({
          from: v => v?.join(',') ?? '',
          to: commaSeparatedToArray,
        })}
        title={t('i18n_config.route_field_services')}
        placeholder="nginx"
        description={t('i18n_config.route_field_services_description')}
      />
      <StoreFormTextAreaField
        state={form.proxmox.files.derived({
          from: v => v?.join('\n') ?? '',
          to: v => (v ? v.split('\n') : []),
        })}
        title={t('i18n_config.route_field_log_files')}
        placeholder="/var/log/nginx/access.log"
        description={t('i18n_config.route_field_log_files_description')}
      />
    </FieldGroup>
  )
}
