import { parseDocumentUrl } from '@/features/news/api/documents.api'
import {
  AppError,
  record,
  request,
  requestResponse,
  readJson,
} from '@/lib/http'

export type Direction = 'ABOVE' | 'BELOW'
export type NotificationItem = {
  id: string
  kind: 'PRICE' | 'ORDER' | 'NEWS' | 'DISCLOSURE'
  symbol: string
  message: string
  originalUrl?: string | null
  createdAt: string
  read: boolean
}
type Rule = { id: string; symbol: string; direction: Direction; target: number }
export type Settings = {
  tradeAlerts: boolean
  newsAlerts: boolean
  disclosureAlerts: boolean
  watched: string[]
}
export type Inbox = Settings & {
  items: NotificationItem[]
  rules: Rule[]
  unreadCount: number
}
const path = '/api/v1/notifications'
const symbol = (s: unknown) => typeof s === 'string' && /^\d{6}$/.test(s)
const id = (v: unknown) =>
  typeof v === 'string' && /^[a-zA-Z0-9_-]{1,80}$/.test(v)
export function parseInbox(value: unknown): Inbox {
  const n = record(value)
  if (
    !n ||
    !Number.isSafeInteger(n.unreadCount) ||
    Number(n.unreadCount) < 0 ||
    !['newsAlerts', 'tradeAlerts', 'disclosureAlerts'].every(
      (k) => typeof n[k] === 'boolean',
    ) ||
    !Array.isArray(n.watched) ||
    n.watched.length > 6 ||
    !n.watched.every(symbol) ||
    !Array.isArray(n.items) ||
    n.items.length > 100 ||
    !n.items.every((x: unknown) => {
      const row = record(x)
      return (
        row &&
        id(row.id) &&
        symbol(row.symbol) &&
        typeof row.kind === 'string' &&
        ['PRICE', 'ORDER', 'NEWS', 'DISCLOSURE'].includes(row.kind) &&
        typeof row.read === 'boolean' &&
        typeof row.message === 'string' &&
        typeof row.createdAt === 'string' &&
        Number.isFinite(Date.parse(row.createdAt))
      )
    }) ||
    !Array.isArray(n.rules) ||
    n.rules.length > 20 ||
    !n.rules.every((x: unknown) => {
      const row = record(x)
      return (
        row &&
        id(row.id) &&
        symbol(row.symbol) &&
        (row.direction === 'ABOVE' || row.direction === 'BELOW') &&
        Number.isSafeInteger(row.target) &&
        Number(row.target) > 0
      )
    })
  )
    throw new AppError('INVALID_RESPONSE')
  const inbox = n as Inbox
  return {
    ...inbox,
    items: inbox.items.map((item) => {
      if (item.kind !== 'NEWS' || !item.originalUrl)
        return { ...item, originalUrl: null }
      try {
        return { ...item, originalUrl: parseDocumentUrl(item.originalUrl) }
      } catch {
        return { ...item, originalUrl: null }
      }
    }),
  }
}
export async function getInbox(token: string, signal: AbortSignal) {
  return parseInbox(
    await request(path, {
      headers: { Authorization: 'Bearer ' + token },
      signal,
    }),
  )
}
export async function changeInbox(
  token: string,
  csrf: string,
  method: string,
  suffix: string,
  body?: unknown,
) {
  const response = await requestResponse(path + suffix, {
    method,
    headers: {
      Authorization: 'Bearer ' + token,
      'X-CSRF-TOKEN': csrf,
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    body: JSON.stringify(body),
  })
  if (!response.ok) await readJson(response)
  if (response.status !== 204) throw new AppError('INVALID_RESPONSE')
}
