import {
  parseStreamQuote,
  type StreamQuote,
} from '@/features/stock/api/market.api'

export type StreamState = 'connecting' | 'connected' | 'reconnecting' | 'failed'

// Native reconnection is closed first: this owner alone schedules bounded retries.
export function watchQuoteStream(
  symbol: string,
  dataset: string,
  accept: (quote: StreamQuote) => void,
  state: (value: StreamState) => void,
): () => void {
  let source: EventSource | undefined
  let retryTimer: ReturnType<typeof setTimeout> | undefined
  let initialTimer: ReturnType<typeof setTimeout> | undefined
  let stopped = false,
    attempts = 0,
    failureStarted: number | undefined
  let healthySince: number | undefined
  const close = () => {
    source?.close()
    source = undefined
    clearTimeout(initialTimer)
  }
  const fail = (retryable: boolean) => {
    if (stopped) return
    if (healthySince !== undefined && Date.now() - healthySince >= 30000) {
      attempts = 0
      failureStarted = undefined
    }
    healthySince = undefined
    close()
    clearTimeout(retryTimer)
    failureStarted ??= Date.now()
    const delay = Math.min(30000, 1000 * 2 ** attempts) + Math.random() * 500
    if (
      !retryable ||
      attempts >= 5 ||
      Date.now() + delay - failureStarted > 120000
    ) {
      state('failed')
      return
    }
    attempts++
    state('reconnecting')
    retryTimer = setTimeout(connect, delay)
  }
  function connect() {
    if (stopped) return
    state(attempts ? 'reconnecting' : 'connecting')
    if (typeof EventSource === 'undefined') {
      fail(false)
      return
    }
    let current: EventSource
    try {
      current = new EventSource(
        `/api/v1/quotes/${encodeURIComponent(symbol)}/stream`,
      )
    } catch {
      fail(false)
      return
    }
    source = current
    let initialized = false
    const active = () => !stopped && current === source
    initialTimer = setTimeout(() => {
      if (active()) fail(true)
    }, 15000)
    const receive = (event: Event) => {
      if (!active()) return
      try {
        if (
          !(event instanceof MessageEvent) ||
          typeof event.data !== 'string' ||
          event.data.length > 16384 ||
          (!initialized && event.type !== 'snapshot')
        )
          throw new Error('invalid stream')
        const quote = parseStreamQuote(JSON.parse(event.data), symbol, dataset)
        accept(quote)
        initialized = true
        clearTimeout(initialTimer)
        healthySince ??= Date.now()
        state('connected')
      } catch {
        fail(false)
      }
    }
    current.addEventListener('snapshot', receive)
    current.addEventListener('quote.updated', receive)
    current.addEventListener('error', () => {
      if (active()) fail(true)
    })
    current.addEventListener('stream.error', (event) => {
      if (!active()) return
      try {
        if (
          !(event instanceof MessageEvent) ||
          typeof event.data !== 'string' ||
          event.data.length > 4096
        )
          throw new Error('invalid stream error')
        const error: unknown = JSON.parse(event.data)
        fail(
          !!error &&
            typeof error === 'object' &&
            'retryable' in error &&
            error.retryable === true,
        )
      } catch {
        fail(false)
      }
    })
  }
  connect()
  return () => {
    stopped = true
    close()
    clearTimeout(retryTimer)
  }
}
