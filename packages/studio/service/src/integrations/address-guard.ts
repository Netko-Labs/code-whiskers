import dns from 'node:dns/promises'
import { BlockList, isIP } from 'node:net'
import { DeliveryError } from './delivery-error'
import type { AddressProblem } from './types'

const PRIVATE_SUBNETS: [string, number, 'ipv4' | 'ipv6'][] = [
  ['0.0.0.0', 8, 'ipv4'],
  ['10.0.0.0', 8, 'ipv4'],
  ['100.64.0.0', 10, 'ipv4'],
  ['127.0.0.0', 8, 'ipv4'],
  ['169.254.0.0', 16, 'ipv4'], // cloud metadata lives here
  ['172.16.0.0', 12, 'ipv4'],
  ['192.0.0.0', 24, 'ipv4'], // and here, on some clouds
  ['192.168.0.0', 16, 'ipv4'],
  ['198.18.0.0', 15, 'ipv4'],
  ['224.0.0.0', 3, 'ipv4'], // multicast, reserved and broadcast
  ['::', 96, 'ipv6'], // loopback, and IPv4 in its first IPv6 spelling
  ['fc00::', 7, 'ipv6'],
  ['fe80::', 10, 'ipv6'],
  ['fec0::', 10, 'ipv6'],
  ['ff00::', 8, 'ipv6'],
]

const PRIVATE = new BlockList()
for (const [network, prefix, family] of PRIVATE_SUBNETS) PRIVATE.addSubnet(network, prefix, family)

/**
 * The IPv4 ranges also hold their addresses mapped into IPv6 (`::ffff:7f00:1`). An address with a
 * zone (`%en0`) only means something on this machine's own links.
 */
export function isPrivateAddress(ip: string): boolean {
  const version = isIP(ip)
  return version === 0 || ip.includes('%') || PRIVATE.check(ip, version === 4 ? 'ipv4' : 'ipv6')
}

async function addressesOf(url: string): Promise<string[]> {
  const host = new URL(url).hostname.replace(/^\[|\]$/g, '')
  if (isIP(host)) return [host]
  const found = await dns.lookup(host, { all: true }).catch(() => [])
  return found.map(({ address }) => address)
}

function problemWith(addresses: string[]): AddressProblem | null {
  if (addresses.length === 0) return 'unresolved'
  return addresses.some(isPrivateAddress) ? 'private' : null
}

/**
 * A webhook is a URL a member typed and studio will POST to. Refuse anything that resolves inside
 * the network — loopback, private ranges, link-local metadata — so it cannot be aimed at
 * services only studio can reach.
 */
export async function addressProblemOf(url: string): Promise<AddressProblem | null> {
  return problemWith(await addressesOf(url))
}

/** Looked up and checked at every send, which then goes to one of these and not to the name. */
export async function publicAddressesOf(url: string): Promise<string[]> {
  const addresses = await addressesOf(url)
  const problem = problemWith(addresses)
  if (problem === 'private') throw new DeliveryError('points inside the network', {})
  if (problem === 'unresolved') {
    throw new DeliveryError('has a host that does not resolve', { isRetryable: true })
  }
  return addresses
}
