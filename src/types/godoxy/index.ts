/** biome-ignore-all assist/source/organizeImports: <Intended> */
import type * as AccessLog from './config/access_log'
import type * as ACL from './config/acl'
import type * as Autocert from './config/autocert'
import type * as Config from './config/config'
import type * as Entrypoint from './config/entrypoint'
import type * as Maxmind from './config/maxmind'
import type * as Notification from './config/notification'
import type * as Providers from './config/providers'

import type * as MiddlewareCompose from './middlewares/middleware_compose'
import type * as Middlewares from './middlewares/middlewares'

import type * as Healthcheck from './providers/healthcheck'
import type * as Homepage from './providers/homepage'
import type * as IdleWatcher from './providers/idlewatcher'
import type * as LoadBalance from './providers/loadbalance'
import type * as Proxmox from './providers/proxmox'
import type * as Routes from './providers/routes'

import type * as GoDoxy from './types'

import _ACLSchema from './acl.schema.json'
import _AutocertSchema from './autocert.schema.json'
import _ConfigSchema from './config.schema.json'
import _DockerRoutesSchema from './docker_routes.schema.json'
import _MaxmindSchema from './maxmind.schema.json'
import _MiddlewareComposeSchema from './middleware_compose.schema.json'
import _RoutesSchema from './routes.schema.json'

// import dereferenced schemas as type
// but offload dereferencing to the client
import type ACLSchemaDeref from './acl.schema.deref.json'
import type AutocertSchemaDeref from './autocert.schema.deref.json'
import type ConfigSchemaDeref from './config.schema.deref.json'
import type DockerRoutesSchemaDeref from './docker_routes.schema.deref.json'
import type MaxmindSchemaDeref from './maxmind.schema.deref.json'
import type MiddlewareComposeSchemaDeref from './middleware_compose.schema.deref.json'
import type RoutesSchemaDeref from './routes.schema.deref.json'

// fixes: ReferenceError: Buffer is not defined on client side
if (typeof window !== 'undefined') {
  window.Buffer = {
    isBuffer: () => false,
  } as unknown as typeof Buffer
}

import { dereference } from '@apidevtools/json-schema-ref-parser'
import { annotateSchemaI18n } from '@/i18n/schema-annotate'

async function dereferenceWithI18n<T>(raw: unknown, schemaName: string): Promise<T> {
  annotateSchemaI18n(raw, schemaName)
  return (await dereference(raw as Parameters<typeof dereference>[0])) as T
}

const ACLSchema = await dereferenceWithI18n<typeof ACLSchemaDeref>(_ACLSchema, 'acl')
const AutocertSchema = await dereferenceWithI18n<typeof AutocertSchemaDeref>(
  _AutocertSchema,
  'autocert'
)
const ConfigSchema = await dereferenceWithI18n<typeof ConfigSchemaDeref>(_ConfigSchema, 'config')
const DockerRoutesSchema = await dereferenceWithI18n<typeof DockerRoutesSchemaDeref>(
  _DockerRoutesSchema,
  'docker_routes'
)
const MaxmindSchema = await dereferenceWithI18n<typeof MaxmindSchemaDeref>(
  _MaxmindSchema,
  'maxmind'
)
const MiddlewareComposeSchema = await dereferenceWithI18n<typeof MiddlewareComposeSchemaDeref>(
  _MiddlewareComposeSchema,
  'middleware_compose'
)
const RoutesSchema = await dereferenceWithI18n<typeof RoutesSchemaDeref>(_RoutesSchema, 'routes')

export {
  ACLSchema,
  AutocertSchema,
  ConfigSchema,
  DockerRoutesSchema,
  MaxmindSchema,
  MiddlewareComposeSchema,
  RoutesSchema,
  type AccessLog,
  type ACL,
  type Autocert,
  type Config,
  type Entrypoint,
  type GoDoxy,
  type Healthcheck,
  type Homepage,
  type IdleWatcher,
  type LoadBalance,
  type Maxmind,
  type MiddlewareCompose,
  type Middlewares,
  type Notification,
  type Providers,
  type Proxmox,
  type Routes,
}
