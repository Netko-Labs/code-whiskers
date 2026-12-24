import { parseStorable } from '../shared/jsonb'
import { MAX_BODY_DEPTH } from './constants'

/** The JSON object an exporter sent; null when it is not one. */
export function payloadOf(bytes: Uint8Array): object | null {
  const payload = parseStorable(bytes, MAX_BODY_DEPTH)
  return typeof payload === 'object' && !Array.isArray(payload) ? payload : null
}
