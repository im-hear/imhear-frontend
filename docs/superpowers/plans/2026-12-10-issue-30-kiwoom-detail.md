# FE #30 Kiwoom detail implementation plan

> Implementation: native execution with TDD and final independent review.

## Goal and design

Issue #30 and BE #16–18 contracts are the approved scope. Keep the common StockPage and existing Vue stack. REST initializes price/chart; EventSource supplies Kiwoom snapshots and updates. Bars remain separate HTTP reads. No synthetic bars, provider calls, credentials, or new dependencies.

Existing API/composable locations stay to avoid a whole-feature migration; new stream ownership lives under features/market. REST and stream DTOs remain distinct; display consumers accept their shared fields. Order comparison is scoped to dataset/symbol, uses 36-digit strings, and survives reconnects. Unordered REST cannot overwrite an ordered tick. Same-order conflicting data is rejected.

The stream closes before bounded application retries (5 retries, backoff 1–30s with jitter, 120s failure window); persistent malformed data stops automatic retry. Initial snapshot timeout 15s. A connection must remain healthy 30s before resetting failure budget. Manual retry is available. Native EventSource cannot inspect pre-stream HTTP error bodies; report generic connection failure, retain REST diagnostics.

One pending latest quote/chart during narration; preserve the displayed snapshot, apply pending on idle. Staleness is reevaluated each second independently from connection state. New same-price events advance time/order without a price-change sound. Bars poll every 5s while visible, not per tick; KIS compatibility keeps quote polling. Requests and stream callbacks are generation-scoped and disposed on symbol change/unmount.

## Tasks

- [x] 1. API contracts: RED Kiwoom tick/REST/bar and SSE validation, source/dataset consistency and order errors; implement; run suite; commit.
- [x] 2. Stream/state: RED initial/update/reconnect/late REST/symbol switch/narration/stale/disposal cases; implement bounded subscription and separate bar requests; run suite; commit.
- [x] 3. UI/proxy: source labels, independent connection state and manual retry, Kiwoom sound/narration, SSE nginx timeout/buffering; browser tests both home paths and live EventSource via local fixture; commit.
- [x] 4. Full lint/format/test/build/E2E/PWA checks, performance comparison and final review; document actual results and limits; commit.

## Review focus

- Same-millisecond distinct trades must compare orderKey, not JS timestamps.
- Failed/late REST must not replace a newer accepted stream quote.
- Narration must not accumulate ticks or change the displayed price underneath speech.
- Retry timers and old source events must not resurrect disposed connections.
- No events must still age fresh data into stale; heartbeat is not quote freshness.

## Performance

Baseline commit 1339ced. Measure build gzip sizes before/after with same Node 26.13.1, and replay 1000 validated stream events with 200 warmup, 3 runs. Proposed local processing p95 budget 5ms/event (not network latency/SLA). Browser navigation must keep at most one detail stream; after leaving, zero. Use synthetic data only. Full live Kiwoom-to-screen and real assistive devices remain separate verification.

## References

- BE docs/quote-sse.md at 017ad77; issue #30.
- https://developer.mozilla.org/en-US/docs/Web/API/EventSource
- https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events

## Completion

See [runtime contract and verification](../../kiwoom-stock-detail.md). No real provider calls, push, or PR creation performed. Final review defects were reproduced and corrected.
