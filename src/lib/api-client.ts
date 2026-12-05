import { Api, type FullRequestParams, type HttpResponse } from './api'
import { type FetchLike, createCsrfFetch } from './csrf'
import { createSessionFetch } from './session-recovery'

export interface GoDoxyError {
  message: string
  subject?: string
  subjects?: string[]
  err?: string | GoDoxyError
  extras?: (string | GoDoxyError)[]
  status?: number
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function normalizeExtraItem(item: unknown): string | GoDoxyError {
  if (typeof item === 'string') return item
  return normalizeGoDoxyError(item)
}

export function normalizeGoDoxyError(input: unknown, fallback = 'Request failed'): GoDoxyError {
  if (typeof input === 'string') {
    return { message: input.trim() || fallback }
  }

  if (input instanceof Error) {
    return { message: input.message || fallback }
  }

  if (isRecord(input)) {
    if (Array.isArray(input.subjects) && 'err' in input) {
      const subjects = input.subjects.map((s) => String(s))
      const inner = normalizeGoDoxyError(input.err, fallback)
      const status = typeof input.status === 'number' ? input.status : inner.status
      return {
        message: inner.message || subjects.join('.'),
        subjects,
        err: inner,
        ...(status !== undefined ? { status } : {}),
      }
    }

    if ('error' in input && input.error !== null && input.error !== undefined) {
      const status = typeof input.status === 'number' ? input.status : undefined
      if (typeof input.error === 'string') {
        const message =
          typeof input.message === 'string' && input.message.trim()
            ? input.message
            : input.error
        return {
          message,
          ...(typeof input.message === 'string' && input.error !== input.message
            ? { err: input.error }
            : {}),
          ...(status !== undefined ? { status } : {}),
        }
      }
      const nested = normalizeGoDoxyError(input.error, fallback)
      return {
        ...nested,
        ...(status !== undefined && nested.status === undefined ? { status } : {}),
      }
    }

    const subject = typeof input.subject === 'string' ? input.subject : undefined
    const err =
      typeof input.err === 'string'
        ? input.err
        : isRecord(input.err)
          ? normalizeGoDoxyError(input.err, fallback)
          : undefined
    const errMessage = typeof err === 'string' ? err : err?.message
    const rawMessage =
      typeof input.message === 'string' && input.message.trim()
        ? input.message
        : (errMessage ??
          subject ??
          (typeof input.statusText === 'string' && input.statusText.trim()
            ? input.statusText
            : fallback))

    const extras = Array.isArray(input.extras) ? input.extras.map(normalizeExtraItem) : undefined
    const status = typeof input.status === 'number' ? input.status : undefined

    return {
      message: rawMessage,
      ...(subject !== undefined ? { subject } : {}),
      ...(err !== undefined ? { err } : {}),
      ...(extras && extras.length > 0 ? { extras } : {}),
      ...(status !== undefined ? { status } : {}),
    }
  }

  return { message: fallback }
}

export function isAbortError(error: unknown): boolean {
  if (error instanceof DOMException) {
    return error.name === 'AbortError'
  }
  if (error instanceof Error) {
    return error.name === 'AbortError'
  }
  return false
}

export interface AbortableRequestController {
  nextSignal: () => AbortSignal
  abort: () => void
  readonly signal: AbortSignal | undefined
}

export function createAbortableRequest(): AbortableRequestController {
  let controller: AbortController | null = null

  return {
    nextSignal(): AbortSignal {
      controller?.abort()
      controller = new AbortController()
      return controller.signal
    },
    abort(): void {
      controller?.abort()
      controller = null
    },
    get signal(): AbortSignal | undefined {
      return controller?.signal
    },
  }
}

export function createTextPlainDefaultFetch(baseFetch: FetchLike = fetch): FetchLike {
  return (input, init) => {
    if (typeof init?.body === 'string') {
      const headers = new Headers(
        init.headers ?? (input instanceof Request ? input.headers : undefined)
      )
      if (!headers.has('Content-Type')) {
        headers.set('Content-Type', 'text/plain')
        return baseFetch(input, { ...init, headers })
      }
    }
    return baseFetch(input, init)
  }
}

export function createApiFetch(baseFetch: FetchLike = fetch): FetchLike {
  return createSessionFetch(createCsrfFetch(createTextPlainDefaultFetch(baseFetch)))
}

export class GoDoxyApiClient extends Api<unknown> {
  constructor(baseFetch: FetchLike = fetch) {
    const wrappedFetch = Object.assign(createApiFetch(baseFetch), {
      preconnect: fetch.preconnect,
    })
    super({
      baseUrl: '/api/v1',
      baseApiParams: {
        credentials: 'same-origin',
      },
      customFetch: wrappedFetch,
    })

    const baseRequest = this.request
    this.request = <T = unknown, E = unknown>(
      params: FullRequestParams
    ): Promise<HttpResponse<T, E>> => {
      const effectiveParams: FullRequestParams =
        typeof params.body === 'string' && !params.type
          ? { ...params, type: 'text/plain' }
          : params
      return baseRequest<T, E>(effectiveParams)
    }
  }
}

export const api = new GoDoxyApiClient()
