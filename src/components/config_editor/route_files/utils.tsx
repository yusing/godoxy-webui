import { Folder, Globe, Wifi } from 'lucide-react'
import type { TranslateParams } from '@/components/i18n'
import type { Route as RouteResponse } from '@/lib/api'
import type { Routes } from '@/types/godoxy'
import type { Port, StreamPort } from '@/types/godoxy/types'
import { Code } from './Code'

type Translate = (key: string, params?: TranslateParams) => string

/*
 * Selectable route schemes for the general section. Display strings are resolved through the
 * translator of the calling component so the list follows the active locale.
 */
function getRouteSchemes(translate: Translate) {
  return [
    {
      label: translate('i18n_config.route_scheme_http'),
      value: 'http',
      icon: Globe,
      description: translate('i18n_config.route_scheme_http_description'),
      cardDescription: (route: Routes.ReverseProxyRoute) => {
        return (
          <span>
            {translate('i18n_config.route_scheme_proxy_to')}{' '}
            <code>
              http://{route.host}:{route.port ?? '80'}
            </code>
          </span>
        )
      },
    },
    {
      label: translate('i18n_config.route_scheme_h2c'),
      value: 'h2c',
      icon: Globe,
      description: translate('i18n_config.route_scheme_h2c_description'),
      cardDescription: (route: Routes.ReverseProxyRoute) => {
        return (
          <span>
            {translate('i18n_config.route_scheme_proxy_to')}{' '}
            <code>
              http://{route.host}:{route.port ?? '80'}
            </code>
          </span>
        )
      },
    },
    {
      label: translate('i18n_config.route_scheme_https'),
      value: 'https',
      icon: Globe,
      description: translate('i18n_config.route_scheme_https_description'),
      cardDescription: (route: Routes.ReverseProxyRoute) => {
        return (
          <span>
            {translate('i18n_config.route_scheme_proxy_to')}{' '}
            <code>
              https://{route.host}:{route.port ?? '443'}
            </code>
          </span>
        )
      },
    },
    {
      label: translate('i18n_config.route_type_file_server'),
      value: 'fileserver',
      icon: Folder,
      description: translate('i18n_config.route_scheme_fileserver_description'),
      cardDescription: (route: Routes.FileServerRoute) => {
        return (
          <span>
            {translate('i18n_config.route_scheme_serve_files_from')} <code>{route.root}</code>
          </span>
        )
      },
    },
    {
      label: translate('i18n_config.route_scheme_tcp'),
      value: 'tcp',
      icon: Wifi,
      description: translate('i18n_config.route_scheme_tcp_description'),
      cardDescription: (route: Routes.StreamRoute) => {
        const port =
          getListeningPort(route.port) || translate('i18n_config.route_scheme_random_port')
        return (
          <span>
            {translate('i18n_config.route_scheme_port_forward_from')}{' '}
            <Code>tcp://:{port}</Code>{' '}
            {translate('i18n_config.route_scheme_port_forward_to')}{' '}
            <Code>
              tcp://{route.host}:{getProxyPort(route.port)}
            </Code>
          </span>
        )
      },
    },
    {
      label: translate('i18n_config.route_scheme_udp'),
      value: 'udp',
      icon: Wifi,
      description: translate('i18n_config.route_scheme_udp_description'),
      cardDescription: (route: Routes.StreamRoute) => {
        const port =
          getListeningPort(route.port) || translate('i18n_config.route_scheme_random_port')
        return (
          <span>
            {translate('i18n_config.route_scheme_port_forward_from')}{' '}
            <Code>udp://:{port}</Code>{' '}
            {translate('i18n_config.route_scheme_port_forward_to')}{' '}
            <Code>
              udp://{route.host}:{getProxyPort(route.port)}
            </Code>
          </span>
        )
      },
    },
  ] as const
}

function isStream(scheme: string | undefined) {
  if (scheme === undefined) return false // defaults to http
  return scheme === 'tcp' || scheme === 'udp'
}

function isHTTP(scheme: string | undefined) {
  if (scheme === undefined) return true // defaults to http
  return scheme === 'http' || scheme === 'https' || scheme === 'h2c'
}

function getProxyPort(port: Port | StreamPort | number | string | undefined): string | undefined {
  if (!port) return undefined
  const s = String(port).split(':')
  if (s.length === 2) return s[1] || undefined
  return s[0] || undefined
}

function getListeningPort(
  port: StreamPort | Port | number | string | undefined
): string | undefined {
  if (!port) return undefined
  const s = String(port).split(':')
  if (s.length === 1) return undefined
  return s[0] || undefined
}

function formatPort(
  listeningPort: string | undefined,
  proxyPort: string | undefined
): Port | StreamPort | undefined {
  if (listeningPort && proxyPort) return `${listeningPort}:${proxyPort}` as StreamPort
  if (listeningPort) return `${listeningPort}:` as StreamPort
  if (proxyPort) return `:${proxyPort}` as StreamPort
  return undefined
}

function getListeningAddress(route: Routes.Route, details?: RouteResponse): string | undefined {
  if (route.scheme !== 'tcp' && route.scheme !== 'udp') {
    const proto = typeof window !== 'undefined' ? window.location.protocol : 'https:'
    return `${proto}//:443`
  }
  const scheme = route.scheme ?? details?.scheme ?? 'http'
  const listeningPort = route.port
    ? getListeningPort(route.port)
    : details?.port.listening?.toString()
  return `${scheme}://:${listeningPort}`
}

function getProxyAddressOrRoot(route: Routes.Route, details?: RouteResponse): string {
  if (route.scheme === 'fileserver') return route.root
  const scheme = route.scheme ?? details?.scheme ?? 'http'
  const host = route.host ?? details?.host ?? ''
  const port = route.port ?? details?.port.proxy ?? (scheme === 'http' ? 80 : 443)
  return `${scheme}://${host}:${getProxyPort(port)}`
}

function getRouteType(scheme: Routes.Route['scheme']) {
  if (scheme === 'fileserver') return 'File Server'
  if (scheme === 'tcp' || scheme === 'udp') return 'Stream'
  return 'Reverse Proxy'
}

/*
 * Catalog key of the route type label. The route type value itself stays untranslated because
 * it is also used in comparisons.
 */
function getRouteTypeKey(scheme: Routes.Route['scheme']) {
  const type = getRouteType(scheme)
  if (type === 'File Server') return 'i18n_config.route_type_file_server'
  if (type === 'Stream') return 'i18n_config.route_type_stream'
  return 'i18n_config.route_type_reverse_proxy'
}

function getIconColorsByScheme(scheme: Routes.Route['scheme']): [string, string] {
  switch (getRouteType(scheme)) {
    case 'File Server':
      return ['bg-green-500/30 border-green-500/20', 'text-green-400']
    case 'Stream':
      return ['bg-indigo-500/30 border-indigo-500/20', 'text-indigo-400']
    case 'Reverse Proxy':
      return ['bg-blue-500/30 border-blue-500/20', 'text-blue-400']
    default:
      return ['bg-gray-500/30 border-gray-500/20', 'text-gray-400']
  }
}

function commaSeparatedToArray(value: string | undefined): string[] {
  return value
    ? value
        .split(',')
        .map(s => s.trim())
        .filter(Boolean)
    : []
}

export {
  commaSeparatedToArray,
  getIconColorsByScheme,
  getListeningAddress,
  getListeningPort,
  getProxyAddressOrRoot,
  getProxyPort,
  getRouteSchemes,
  getRouteType,
  getRouteTypeKey,
  formatPort,
  isHTTP,
  isStream,
}
