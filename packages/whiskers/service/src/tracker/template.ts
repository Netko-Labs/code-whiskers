import { MAX_FILLED_VALUE_CHARS, MAX_FILLED_VALUES } from './constants'

/** `%s`, `%-5.2f`, `%(name)s`, and `%%` for the sign itself. Bounded, because anybody writes one. */
const PLACEHOLDER = /%(?:%|(?:\(([^)]{1,100})\))?[-#0 +]{0,5}\d{0,4}(?:\.\d{1,4})?[a-zA-Z])/g

function textOf(value: unknown): string {
  const text = typeof value === 'object' ? JSON.stringify(value) : String(value)
  return text.slice(0, MAX_FILLED_VALUE_CHARS)
}

/** Some SDKs send a message's values apart and leave it to the server to put them in. */
export function filledWith(template: string, params: unknown): string {
  if (!params || typeof params !== 'object') return template
  const values = new Map(Object.entries(params))
  let next = 0
  return template.replace(PLACEHOLDER, (placeholder, name?: string) => {
    if (placeholder === '%%') return '%'
    const value = next < MAX_FILLED_VALUES ? values.get(name ?? String(next)) : undefined
    next += 1
    return value === undefined ? placeholder : textOf(value)
  })
}
