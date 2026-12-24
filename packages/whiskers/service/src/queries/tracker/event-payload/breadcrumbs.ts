import type { EventCrumb } from '../types'
import { MAX_CRUMB_CHARS, MAX_CRUMBS } from './constants'
import { cut, instant, list, obj, str } from './loose'
import { readable, withoutCredentials } from './readable'
import type { Loose } from './types'

/** Cut once, at the end, so what it says is missing is all that is missing. */
const WHOLE = Number.POSITIVE_INFINITY

/** What the SDK's console text says for anything that is not plain text. */
const LOST_OBJECT = '[object Object]'

const inline = (value: unknown) => (typeof value === 'string' ? value : JSON.stringify(value))

/** Browsers send the plain name; Node's SDK the one OpenTelemetry has now, or had before v11. */
const methodOf = (data: Loose) =>
  str(data.method) ?? str(data['http.request.method']) ?? str(data['http.method'])

/** Node's SDK sends the query apart, under two names again; a browser leaves it on the address. */
function addressOf(data: Loose): string {
  const query = str(data['url.query'], WHOLE) ?? str(data['http.query'], WHOLE)
  return `${str(data.url, WHOLE)}${query ? `?${query.replace(/^\?/, '')}` : ''}`
}

/** What happened, for a crumb whose SDK sent only its parts. */
function described(data: Loose): string {
  const { url, from, to } = data
  if (str(url)) {
    const status = str(data.status_code)
    const request = [methodOf(data), addressOf(data)].filter(Boolean).join(' ')
    return status ? `${request} → ${status}` : request
  }
  if (str(from) && str(to)) return `${from} → ${to}`
  return Object.entries(readable(data) ?? {})
    .map(([name, value]) => `${name}=${inline(value)}`)
    .join(' ')
}

/** A logged object is lost in the text, but not in the arguments beside it. */
function said(message: string | null, data: Loose): string | null {
  if (!message?.includes(LOST_OBJECT) || !Array.isArray(data.arguments)) return message
  return Object.values(readable({ ...data.arguments }) ?? {})
    .map(inline)
    .join(' ')
}

function toCrumb(raw: unknown): EventCrumb {
  const crumb = obj(raw)
  const data = obj(crumb.data)
  return {
    timestamp: instant(crumb.timestamp),
    type: str(crumb.type),
    category: str(crumb.category) ?? str(crumb.type) ?? 'default',
    level: str(crumb.level) ?? 'info',
    message: cut(
      withoutCredentials(said(str(crumb.message, WHOLE), data) ?? described(data)),
      MAX_CRUMB_CHARS,
    ),
  }
}

/** Oldest first, as sent; past the limit it is the oldest that go. */
export const breadcrumbsOf = (event: Loose): EventCrumb[] =>
  list(event.breadcrumbs).slice(-MAX_CRUMBS).map(toCrumb)

export const breadcrumbTotalOf = (event: Loose): number => list(event.breadcrumbs).length
