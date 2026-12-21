import axios from 'axios'

export class AppError extends Error {
  constructor(
    readonly code: string,
    readonly status?: number,
    readonly traceId?: string,
  ) {
    super(code)
    this.name = 'AppError'
  }
}
type ObservedFetchOptions = RequestInit & {
  onResponseHeaders?: (status: number) => void
}

// Keep one adapter environment; each request owns its observer, not a global status.
async function fetchWithStatus(
  input: URL | Request | string,
  init?: RequestInit,
): Promise<Response> {
  const { onResponseHeaders, ...options } = (init ?? {}) as ObservedFetchOptions
  const response = await fetch(input, options)
  onResponseHeaders?.(response.status)
  return response
}

// Keep browser redirect/cache policy: XHR cannot reject redirects before following them.
const client = axios.create({
  adapter: 'fetch',
  timeout: 15000,
  responseType: 'text',
  transformResponse: [(body: unknown) => body],
  validateStatus: () => true,
  withXSRFToken: false,
  env: { fetch: fetchWithStatus },
  fetchOptions: { cache: 'no-store', redirect: 'error' },
})

export type HttpResponse = {
  readonly status: number
  readonly ok: boolean
  readonly headers: Headers
  json(): Promise<unknown>
}

function endpoint(path: string): string {
  if (
    !path.startsWith('/api/') ||
    path.includes('\\') ||
    /\s/.test(path) ||
    Array.from(path).some(
      (char) => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127,
    )
  )
    throw new AppError('INVALID_ENDPOINT')
  const url = new URL(path, window.location.origin)
  if (
    url.origin !== window.location.origin ||
    !url.pathname.startsWith('/api/') ||
    url.hash
  )
    throw new AppError('INVALID_ENDPOINT')
  return url.href
}

export async function requestResponse(
  path: string,
  init: RequestInit & { timeoutMs?: number } = {},
): Promise<HttpResponse> {
  const url = endpoint(path)
  if (init.signal?.aborted) throw new AppError('REQUEST_CANCELLED')
  let status: number | undefined
  try {
    const headers = new Headers(init.headers)
    if (!headers.has('Accept')) headers.set('Accept', 'application/json')
    const response = await client.request<string>({
      url,
      timeout: init.timeoutMs ?? client.defaults.timeout,
      method: init.method ?? 'GET',
      data: init.body,
      signal: init.signal ?? undefined,
      headers: Object.fromEntries(headers.entries()),
      fetchOptions: {
        onResponseHeaders: (received: number) => {
          status = received
        },
      },
    })
    const body = response.data
    const responseHeaders = new Headers()
    for (const [name, value] of Object.entries(response.headers)) {
      if (typeof value === 'string' || typeof value === 'number')
        responseHeaders.set(name, String(value))
      else if (Array.isArray(value)) responseHeaders.set(name, value.join(', '))
    }
    // Do not expose AxiosResponse/AxiosError: their config contains credentials and request bodies.
    return {
      status: response.status,
      ok: response.status >= 200 && response.status < 300,
      headers: responseHeaders,
      async json(): Promise<unknown> {
        return JSON.parse(body) as unknown
      },
    }
  } catch (error) {
    if (error instanceof AppError) throw error
    if (init.signal?.aborted || axios.isCancel(error))
      throw new AppError('REQUEST_CANCELLED', status)
    if (
      axios.isAxiosError(error) &&
      (error.code === 'ETIMEDOUT' || error.code === 'ECONNABORTED')
    )
      throw new AppError('REQUEST_TIMEOUT', status)
    if (status !== undefined) throw new AppError('INVALID_RESPONSE', status)
    throw new AppError('NETWORK_ERROR')
  }
}

export async function request(
  path: string,
  init: RequestInit & { timeoutMs?: number } = {},
): Promise<unknown> {
  const response = await requestResponse(path, init)
  if (response.status === 202 || response.status === 204) return undefined
  return readJson(response)
}

export async function readJson(response: HttpResponse): Promise<unknown> {
  let body: unknown
  try {
    body = await response.json()
  } catch {
    throw new AppError('INVALID_RESPONSE', response.status)
  }
  if (!response.ok) {
    const problem = record(body)
    const code =
      typeof problem?.code === 'string' &&
      /^[A-Z][A-Z0-9_]{0,99}$/.test(problem.code)
        ? problem.code
        : 'HTTP_ERROR'
    const trace =
      typeof problem?.traceId === 'string' &&
      /^[a-zA-Z0-9_-]{1,100}$/.test(problem.traceId)
        ? problem.traceId
        : undefined
    throw new AppError(code, response.status, trace)
  }
  return body
}
export function record(value: unknown): Record<string, unknown> | undefined {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined
}
