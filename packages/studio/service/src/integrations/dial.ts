import net from 'node:net'
import { CONNECT_TIMEOUT_MS, CONNECTS_MAX } from './constants'

/** The URL with an address in the place of its name. */
export function urlAt(url: string, address: string): URL {
  const target = new URL(url)
  target.hostname = net.isIPv6(address) ? `[${address}]` : address
  return target
}

/**
 * Of a service's addresses the first to take a connection, so one that is down does not cost the
 * delivery. When none does it is the first listed, and the request itself finds out why.
 */
export async function firstToConnect(url: string, addresses: string[]): Promise<string> {
  const [first = '', ...others] = addresses
  if (others.length === 0) return first
  const port = Number(new URL(url).port || 443)
  const sockets: net.Socket[] = []
  const connections = addresses.slice(0, CONNECTS_MAX).map(
    (host) =>
      new Promise<string>((resolve, reject) => {
        const socket = net.connect({ host, port, timeout: CONNECT_TIMEOUT_MS })
        sockets.push(socket)
        socket.once('connect', () => resolve(host))
        socket.once('timeout', reject)
        socket.on('error', reject)
      }),
  )
  const fastest = await Promise.any(connections).catch(() => first)
  for (const socket of sockets) socket.destroy()
  return fastest
}
