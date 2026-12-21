import { afterEach, describe, expect, it, vi } from 'vitest'
import { AppError, request, requestResponse } from '@/lib/http'

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
  document.cookie = 'XSRF-TOKEN=; Max-Age=0; Path=/'
})

describe('Axios HTTP boundary through its real fetch adapter', () => {
  it.each([
    { 'X-CSRF-TOKEN': 'explicit' },
    new Headers({ 'X-CSRF-TOKEN': 'explicit' }),
    [['X-CSRF-TOKEN', 'explicit']] as [string, string][],
  ])(
    'keeps browser policy and request headers without cookie-derived XSRF',
    async (headers) => {
      document.cookie = 'XSRF-TOKEN=unrelated-cookie; Path=/'
      const fetcher = vi.fn().mockResolvedValue(json({ accepted: true }))
      vi.stubGlobal('fetch', fetcher)
      expect(
        await request('/api/v1/example?symbol=005930', {
          method: 'POST',
          headers,
          body: JSON.stringify({ consent: false }),
          credentials: 'include',
          redirect: 'follow',
          cache: 'force-cache',
        }),
      ).toEqual({ accepted: true })
      const wire = fetcher.mock.calls[0]?.[0] as Request
      expect(fetcher.mock.calls[0]?.[1]).not.toHaveProperty('onResponseHeaders')
      expect(wire.url).toBe(
        window.location.origin + '/api/v1/example?symbol=005930',
      )
      expect(wire.method).toBe('POST')
      expect(wire.credentials).toBe('same-origin')
      expect(wire.cache).toBe('no-store')
      expect(wire.redirect).toBe('error')
      expect(wire.headers.get('Accept')).toBe('application/json')
      expect(wire.headers.get('X-CSRF-TOKEN')).toBe('explicit')
      expect(wire.headers.has('X-XSRF-TOKEN')).toBe(false)
      expect(await wire.clone().json()).toEqual({ consent: false })
      expect(fetcher).toHaveBeenCalledTimes(1)
    },
  )

  it.each([
    'https://example.test/api/v1/private',
    '//example.test/api/v1/private',
    '/api/../../private',
    '/api/%2e%2e/private',
    '/api/\\example.test/private',
    '/api/v1/private#secret',
    '/api/v1/pri\nvate',
  ])('rejects invalid endpoint %s before sending credentials', async (path) => {
    const fetcher = vi.fn()
    vi.stubGlobal('fetch', fetcher)
    await expect(request(path)).rejects.toMatchObject({
      code: 'INVALID_ENDPOINT',
    })
    expect(fetcher).not.toHaveBeenCalled()
  })

  it.each([202, 204])(
    'accepts empty %s without parsing a JSON body',
    async (status) => {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue(new Response(null, { status })),
      )
      expect(await request('/api/v1/empty')).toBeUndefined()
    },
  )

  it('preserves HTTP status and headers for feature-specific failure parsing', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(json({ code: 'INTERNAL_ERROR' }, 500)),
    )
    const response = await requestResponse('/api/v1/news')
    expect(response.status).toBe(500)
    expect(response.ok).toBe(false)
    expect(response.headers.get('content-type')).toBe('application/json')
    expect(await response.json()).toEqual({ code: 'INTERNAL_ERROR' })
    expect(response).not.toHaveProperty('config')
    expect(response).not.toHaveProperty('request')
  })

  it('never exposes credentials, raw server details or Axios config and never repeats a write', async () => {
    const fetcher = vi.fn().mockResolvedValue(
      json(
        {
          code: 'AUTH_SERVICE_UNAVAILABLE',
          traceId: 'trace-123',
          detail: 'raw-provider-secret',
        },
        503,
      ),
    )
    vi.stubGlobal('fetch', fetcher)
    const failure = await request('/api/v1/auth/password/login', {
      method: 'POST',
      headers: { Authorization: 'Bearer private-token' },
      body: JSON.stringify({ password: 'private-password' }),
    }).catch((error: unknown) => error)
    expect(failure).toBeInstanceOf(AppError)
    expect(failure).toMatchObject({
      code: 'AUTH_SERVICE_UNAVAILABLE',
      status: 503,
      traceId: 'trace-123',
    })
    expect(JSON.stringify(failure)).not.toMatch(
      /private-token|private-password|raw-provider-secret|config|cause/,
    )
    expect(fetcher).toHaveBeenCalledTimes(1)
  })

  it('sanitizes invalid server codes and trace identifiers', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          json(
            { code: '<script>secret</script>', traceId: 'private\ntrace' },
            400,
          ),
        ),
    )
    await expect(request('/api/v1/example')).rejects.toMatchObject({
      code: 'HTTP_ERROR',
      status: 400,
      traceId: undefined,
    })
  })

  it('rejects HTML, empty and malformed JSON instead of silently accepting Axios text fallback', async () => {
    const fetcher = vi.fn()
    vi.stubGlobal('fetch', fetcher)
    for (const body of ['<html>SPA</html>', '', '{"broken":']) {
      fetcher.mockResolvedValueOnce(new Response(body))
      await expect(request('/api/v1/example')).rejects.toMatchObject({
        code: 'INVALID_RESPONSE',
        status: 200,
      })
    }
  })

  it('normalizes network failures without retaining sensitive request configuration', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockRejectedValue(
          new TypeError('Failed to fetch private-provider-detail'),
        ),
    )
    const failure = await request('/api/v1/example', {
      headers: { Authorization: 'Bearer private-token' },
    }).catch((error: unknown) => error)
    expect(failure).toBeInstanceOf(AppError)
    expect(failure).toMatchObject({ code: 'NETWORK_ERROR' })
    expect(JSON.stringify(failure)).not.toMatch(/private|config|request|cause/)
  })

  it('does not dispatch an already-cancelled request', async () => {
    const fetcher = vi.fn()
    vi.stubGlobal('fetch', fetcher)
    const controller = new AbortController()
    controller.abort()
    await expect(
      request('/api/v1/example', { signal: controller.signal }),
    ).rejects.toMatchObject({ code: 'REQUEST_CANCELLED' })
    expect(fetcher).not.toHaveBeenCalled()
  })

  it.each(['cancel', 'timeout'] as const)(
    'settles in-flight %s and releases its deadline',
    async (action) => {
      vi.useFakeTimers()
      let wire: Request | undefined
      const fetcher = vi.fn((input: Request) => {
        wire = input
        return new Promise<Response>((_resolve, reject) => {
          input.signal.addEventListener(
            'abort',
            () => reject(input.signal.reason),
            { once: true },
          )
        })
      })
      vi.stubGlobal('fetch', fetcher)
      const controller = new AbortController()
      const pending = request('/api/v1/example', { signal: controller.signal })
      const result = expect(pending).rejects.toMatchObject({
        code: action === 'cancel' ? 'REQUEST_CANCELLED' : 'REQUEST_TIMEOUT',
      })
      await vi.advanceTimersByTimeAsync(0)
      expect(fetcher).toHaveBeenCalledTimes(1)
      if (action === 'cancel') controller.abort()
      else await vi.advanceTimersByTimeAsync(15000)
      await result
      expect(wire?.signal.aborted).toBe(true)
      expect(vi.getTimerCount()).toBe(0)
    },
  )

  it('cleans up the timeout after success and does not turn a later abort into failure', async () => {
    vi.useFakeTimers()
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json({ ok: true })))
    const controller = new AbortController()
    expect(
      await request('/api/v1/example', { signal: controller.signal }),
    ).toEqual({ ok: true })
    controller.abort()
    expect(vi.getTimerCount()).toBe(0)
  })

  it.each([200, 401, 403, 503])(
    'preserves received status %s when its response body exceeds the deadline',
    async (status) => {
      vi.useFakeTimers()
      vi.stubGlobal(
        'fetch',
        vi.fn((input: Request) =>
          Promise.resolve(
            new Response(
              new ReadableStream({
                start(controller) {
                  controller.enqueue(new TextEncoder().encode('{"partial":'))
                  input.signal.addEventListener(
                    'abort',
                    () => controller.error(input.signal.reason),
                    { once: true },
                  )
                },
              }),
              { status, headers: { 'Content-Type': 'application/json' } },
            ),
          ),
        ),
      )
      const pending = request('/api/v1/example').catch(
        (error: unknown) => error,
      )
      await vi.advanceTimersByTimeAsync(15000)
      const failure = await pending
      expect(failure).toBeInstanceOf(AppError)
      expect(failure).toMatchObject({ code: 'REQUEST_TIMEOUT', status })
      expect(vi.getTimerCount()).toBe(0)
    },
  )

  it.each([401, 403, 503])(
    'preserves status %s after a truncated response without leaking its contents',
    async (status) => {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue(
          new Response(
            new ReadableStream({
              start(controller) {
                controller.error(new TypeError('sensitive-provider-detail'))
              },
            }),
            { status },
          ),
        ),
      )
      const failure = await request('/api/v1/example', {
        headers: { Authorization: 'Bearer sensitive-token' },
      }).catch((error: unknown) => error)
      expect(failure).toBeInstanceOf(AppError)
      expect(failure).toMatchObject({ code: 'INVALID_RESPONSE', status })
      expect(JSON.stringify(failure)).not.toMatch(
        /sensitive|config|request|response|cause/,
      )
    },
  )

  it('keeps cancellation distinct after receiving unauthorized headers and releases the deadline', async () => {
    vi.useFakeTimers()
    vi.stubGlobal(
      'fetch',
      vi.fn((input: Request) =>
        Promise.resolve(
          new Response(
            new ReadableStream({
              start(controller) {
                input.signal.addEventListener(
                  'abort',
                  () => controller.error(input.signal.reason),
                  { once: true },
                )
              },
            }),
            { status: 401 },
          ),
        ),
      ),
    )
    const controller = new AbortController()
    const pending = request('/api/v1/example', { signal: controller.signal })
    const result = expect(pending).rejects.toMatchObject({
      code: 'REQUEST_CANCELLED',
      status: 401,
    })
    await vi.advanceTimersByTimeAsync(0)
    controller.abort()
    await result
    expect(vi.getTimerCount()).toBe(0)
  })

  it.each([202, 204])(
    'cleans the deadline for an empty %s response',
    async (status) => {
      vi.useFakeTimers()
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue(new Response(null, { status })),
      )
      expect(await request('/api/v1/empty')).toBeUndefined()
      expect(vi.getTimerCount()).toBe(0)
    },
  )

  it('does not reuse another requests received status for a pre-header network failure', async () => {
    let failBody!: () => void
    let received!: () => void
    const headers = new Promise<void>((resolve) => {
      received = resolve
    })
    const fetcher = vi
      .fn()
      .mockImplementationOnce(() => {
        const response = new Response(
          new ReadableStream({
            start(controller) {
              failBody = () =>
                controller.error(new TypeError('body disconnected'))
            },
          }),
          { status: 401 },
        )
        received()
        return Promise.resolve(response)
      })
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
    vi.stubGlobal('fetch', fetcher)
    const first = request('/api/v1/first')
    const rejected = expect(first).rejects.toMatchObject({
      code: 'INVALID_RESPONSE',
      status: 401,
    })
    await headers
    await expect(request('/api/v1/second')).rejects.toMatchObject({
      code: 'NETWORK_ERROR',
      status: undefined,
    })
    failBody()
    await rejected
    expect(fetcher).toHaveBeenCalledTimes(2)
  })
})
