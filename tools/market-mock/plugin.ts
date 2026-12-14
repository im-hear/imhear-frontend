import type { Plugin } from 'vite'
import type { ServerResponse } from 'node:http'
import { demoBars, demoQuote, supportsSymbol, type Scenario } from './data.ts'

export function marketMock(scenario: Scenario): Plugin {
  const clients = new Map<ServerResponse, ReturnType<typeof setInterval>>()
  function dispose() {
    for (const [res, timer] of clients) {
      clearInterval(timer)
      res.end()
    }
    clients.clear()
  }
  return {
    closeBundle: dispose,
    name: 'development-market-mock',
    apply: 'serve',
    transformIndexHtml() {
      return [
        {
          tag: 'aside',
          attrs: {
            role: 'note',
            style:
              'padding:12px;background:#fff3cd;color:#302500;text-align:center;font:16px/1.5 sans-serif',
          },
          children: `테스트 시세 · 실제 키움 데이터가 아닙니다 · ${scenario} · 가상 24시간 시계열`,
          injectTo: 'body-prepend',
        },
      ]
    },
    configureServer(server) {
      server.httpServer?.once('close', dispose)
      server.middlewares.use((req, res, next) => {
        const url = new URL(req.url ?? '/', 'http://localhost')
        if (!url.pathname.startsWith('/api/')) return next()
        res.setHeader('Cache-Control', 'no-store')
        const json = (status: number, value: unknown) => {
          res.writeHead(status, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify(value))
        }
        const route = /^\/api\/v1\/(quotes|bars)\/(\d{6})(\/stream)?$/.exec(
          url.pathname,
        )
        if (!route || !supportsSymbol(route[2]!))
          return json(404, { code: 'QUOTE_NOT_FOUND' })
        if (req.method !== 'GET')
          return json(405, { code: 'METHOD_NOT_ALLOWED' })
        const symbol = route[2]!
        if (route[1] === 'quotes' && route[3]) {
          res.writeHead(200, {
            'Content-Type': 'text/event-stream',
            'X-Accel-Buffering': 'no',
          })
          const send = (type: string) => {
            const quote = demoQuote(symbol, Date.now())
            const {
              eventId: _eventId,
              policyVersion: _policy,
              previousClose: _previous,
              ...payload
            } = quote
            void _eventId
            void _policy
            void _previous
            if (
              !res.write(
                `id: ${quote.orderKey}\nevent: ${type}\ndata: ${JSON.stringify(payload)}\n\n`,
              )
            )
              res.end()
          }
          send('snapshot')
          const timer = setInterval(() => send('quote.updated'), 3000)
          clients.set(res, timer)
          res.once('close', () => {
            clearInterval(timer)
            clients.delete(res)
          })
          return
        }
        if (route[3]) return json(404, { code: 'QUOTE_NOT_FOUND' })
        if (route[1] === 'quotes')
          return json(200, demoQuote(symbol, Date.now()))
        try {
          return json(
            200,
            demoBars(
              symbol,
              url.searchParams.get('start') ?? '',
              url.searchParams.get('end') ?? '',
              Number(url.searchParams.get('intervalMinutes')),
              Date.now(),
              scenario,
            ),
          )
        } catch {
          return json(400, { code: 'INVALID_MARKET_QUERY' })
        }
      })
    },
  }
}
