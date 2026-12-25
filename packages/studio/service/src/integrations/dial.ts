import net from 'node:net'
import { CONNECT_TIMEOUT_MS, CONNECTS_MAX } from './constants'

/** What a certificate is made out to: a name or an address, an IPv6 one without its brackets. */
export const hostOf = (url: string) => new URL(url).hostname.replace(/^\[|\]$/g, '')

/** The URL with an address in the place of its name. */
export function urlAt(url: string, address: string): URL {
  const target = new URL(url)
  target.hostname = net.isIPv6(address) ? `[${address}]` : address
  return target
}

/**
 * Of a service's addresses the first to take a connection, so one that is down does not cost the
 * delivery. A few are tried at once, and the next takes the place of one that fails. When none takes
 * one it is the first listed, and the request itself finds out why.
 */
export async function firstToConnect(url: string, addresses: string[]): Promise<string> {
  const [first = '', ...others] = addresses
  if (others.length === 0) return first
  const port = Number(new URL(url).port || 443)
  const deadline = Date.now() + CONNECT_TIMEOUT_MS
  const untried = [...addresses]
  const sockets: net.Socket[] = []

  const tryNext = async (): Promise<string> => {
    const host = untried.shift()
    const timeout = deadline - Date.now()
    if (!host || timeout <= 0) throw new Error('no address takes a connection')
    const connection = new Promise<string>((resolve, reject) => {
      const socket = net.connect({ host, port, timeout })
      sockets.push(socket)
      socket.once('connect', () => resolve(host))
      socket.once('timeout', reject)
      socket.on('error', reject)
    })
    return await connection.catch(tryNext)
  }

  const fastest = await Promise.any(Array.from({ length: CONNECTS_MAX }, tryNext)).catch(
    () => first,
  )
  // Whatever fails from here on starts no other.
  untried.length = 0
  for (const socket of sockets) socket.destroy()
  return fastest
}
