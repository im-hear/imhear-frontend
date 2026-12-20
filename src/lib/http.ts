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
export async function request(
  path: string,
  init: RequestInit = {},
): Promise<unknown> {
  if (!path.startsWith('/api/') || path.startsWith('//'))
    throw new AppError('INVALID_ENDPOINT')
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 15000)
  const abort = () => controller.abort()
  init.signal?.addEventListener('abort', abort, { once: true })
  try {
    const response = await fetch(path, {
      ...init,
      signal: controller.signal,
      credentials: 'same-origin',
      cache: 'no-store',
      redirect: 'error',
      headers: { Accept: 'application/json', ...init.headers },
    })
    if (response.status === 202 || response.status === 204) return undefined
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
  } catch (error) {
    if (error instanceof AppError) throw error
    throw new AppError(
      controller.signal.aborted ? 'REQUEST_CANCELLED' : 'NETWORK_ERROR',
    )
  } finally {
    clearTimeout(timeout)
    init.signal?.removeEventListener('abort', abort)
  }
}
export function record(value: unknown): Record<string, unknown> | undefined {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined
}
