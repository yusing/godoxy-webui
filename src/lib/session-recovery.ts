import { type FetchLike, getCSRFToken } from './csrf'

export const AUTH_CHECK_ENDPOINT = '/api/v1/auth/check'
export const AUTH_LOGOUT_ENDPOINT = '/api/v1/auth/logout'
export const LOGIN_PATHNAME = '/login'

export interface SessionWindowLike {
  location: {
    pathname: string
    reload: () => void
  }
}

function getDefaultWindow(): SessionWindowLike | undefined {
  if (typeof window === 'undefined') return undefined
  return window
}

let reloadInFlight = false
let probeInFlight: Promise<Response | null> | null = null

export function resetSessionRecoveryState(): void {
  reloadInFlight = false
  probeInFlight = null
}

export function triggerSessionReload(
  win: SessionWindowLike | undefined = getDefaultWindow()
): boolean {
  if (!win) return false
  if (win.location.pathname === LOGIN_PATHNAME) return false
  if (reloadInFlight) return false

  reloadInFlight = true
  try {
    win.location.reload()
  } finally {
    setTimeout(() => {
      reloadInFlight = false
    }, 0)
  }
  return true
}

export function createSessionFetch(
  baseFetch: FetchLike = fetch,
  getWindow: () => SessionWindowLike | undefined = getDefaultWindow
): FetchLike {
  return async (input, init) => {
    const response = await baseFetch(input, init)
    if (response.status === 401) {
      triggerSessionReload(getWindow())
    }
    return response
  }
}

export const sessionFetch: FetchLike = createSessionFetch()

export function probeSession(
  fetchImpl: FetchLike = sessionFetch
): Promise<Response | null> {
  if (probeInFlight) return probeInFlight

  probeInFlight = fetchImpl(AUTH_CHECK_ENDPOINT, {
    method: 'HEAD',
    credentials: 'include',
    redirect: 'manual',
  })
    .catch(() => null)
    .finally(() => {
      probeInFlight = null
    })

  return probeInFlight
}

export function handleUnexpectedWebSocketClose(
  code: number,
  shouldConnect: boolean,
  fetchImpl: FetchLike = sessionFetch
): Promise<Response | null> | null {
  if (!shouldConnect || code === 1000) {
    return null
  }
  return probeSession(fetchImpl)
}

export interface LogoutFormLike {
  querySelector: (selector: string) => { value: string } | null
  submit: () => void
}

export async function performOIDCSafeLogout(
  form: LogoutFormLike,
  options?: {
    fetchImpl?: FetchLike
    readToken?: () => string | null
  }
): Promise<boolean> {
  const fetchImpl = options?.fetchImpl ?? fetch
  const readToken = options?.readToken ?? (() => getCSRFToken())

  try {
    const res = await fetchImpl(AUTH_CHECK_ENDPOINT, {
      method: 'HEAD',
      credentials: 'include',
      redirect: 'error',
    })
    if (!res.ok && res.status !== 401) {
      return false
    }
  } catch {
    return false
  }

  const token = readToken() ?? ''
  const csrfInput = form.querySelector('input[name="csrf_token"]')
  if (csrfInput) {
    csrfInput.value = token
  }

  form.submit()
  return true
}
