import {
  Bell,
  Brain,
  Globe,
  Key,
  Link,
  type LucideIcon,
  Plus,
  Route,
  Server,
  Settings,
  Shield,
  SlidersHorizontal,
} from 'lucide-react'

import AccessControlConfigContent from './general_config/AccessControl'
import AutocertConfigContent from './general_config/AutocertConfigContent'
import DefaultValuesConfigContent from './general_config/DefaultValues'
import DomainMatchingConfigContent from './general_config/DomainMatching'
import EntrypointConfigContent from './general_config/EntrypointConfig'
import MaxmindConfigContent from './general_config/Maxmind'
import NotificationsConfigContent from './general_config/NotificationsConfig'
import ProxmoxConfigContent from './general_config/ProxmoxConfig'
import RouteProviderConfigContent from './general_config/RouteProviderConfig'
import MiddlewareComposeFormContent from './middleware_compose/MiddlewareComposeForm'
import NewRouteFormContent from './route_files/NewRouteForm'
import RouteListContent from './route_files/RouteList'

export type Section = {
  id: string
  label: string
  icon: LucideIcon
  Content: (props: { isActive: boolean }) => React.ReactNode
  preload?: boolean
  diffPaths?: string[]
}

const configSections = [
  {
    id: 'autocert',
    label: 'i18n_config.section_autocert',
    icon: Shield,
    Content: AutocertConfigContent,
    diffPaths: ['autocert', 'inbound_mtls_profiles'],
  },
  {
    id: 'access-control',
    label: 'i18n_config.section_access_control',
    icon: Key,
    Content: AccessControlConfigContent,
    diffPaths: ['acl'],
  },
  {
    id: 'entrypoint',
    label: 'i18n_config.section_entrypoint',
    icon: Globe,
    Content: EntrypointConfigContent,
    diffPaths: ['entrypoint'],
  },
  {
    id: 'route-providers',
    label: 'i18n_config.section_route_providers',
    icon: Route,
    Content: RouteProviderConfigContent,
    diffPaths: ['providers.include', 'providers.docker', 'provider.agents'],
  },
  {
    id: 'proxmox',
    label: 'i18n_config.section_proxmox',
    icon: Server,
    Content: ProxmoxConfigContent,
    diffPaths: ['providers.proxmox'],
  },
  {
    id: 'maxmind',
    label: 'i18n_config.section_maxmind',
    icon: Brain,
    Content: MaxmindConfigContent,
    diffPaths: ['providers.maxmind'],
  },
  {
    id: 'notifications',
    label: 'i18n_config.section_notifications',
    icon: Bell,
    Content: NotificationsConfigContent,
    diffPaths: ['providers.notification'],
  },
  {
    id: 'match-domains',
    label: 'i18n_config.section_match_domains',
    icon: Link,
    Content: DomainMatchingConfigContent,
    diffPaths: ['match_domains'],
  },
  {
    id: 'default-values',
    label: 'i18n_config.section_default_values',
    icon: Settings,
    Content: DefaultValuesConfigContent,
    diffPaths: ['defaults'],
  },
  // {
  //   id: 'homepage',
  //   label: 'Homepage',
  //   icon: Home,
  //   description: 'Homepage configuration',
  // },
] as const satisfies Section[]

const middlewareSections = [
  {
    id: 'middleware-list',
    label: 'i18n_config.section_middleware_list',
    icon: SlidersHorizontal,
    Content: MiddlewareComposeFormContent,
  },
] as const satisfies Section[]

const includeFileSections = [
  {
    id: 'route-list',
    label: 'i18n_config.section_route_list',
    icon: Route,
    Content: RouteListContent,
  },
  {
    id: 'new-route',
    label: 'i18n_config.section_new_route',
    icon: Plus,
    Content: NewRouteFormContent,
    preload: true,
  },
] as const satisfies Section[]

export const sectionsByFileType = {
  config: { label: 'i18n_config.group_config', sections: configSections },
  middleware: { label: 'i18n_config.group_middleware', sections: middlewareSections },
  provider: { label: 'i18n_config.group_provider', sections: includeFileSections },
} as const
