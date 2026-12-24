import { lookup } from 'node:dns/promises'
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

/** The IPv4 ranges also hold their addresses mapped into IPv6 (`::ffff:7f00:1`). */
export function isPrivateAddress(ip: string): boolean {
  const [address = ''] = ip.split('%')
  const version = isIP(address)
  return version === 0 || PRIVATE.check(address, version === 4 ? 'ipv4' : 'ipv6')
}

/**
 * A webhook is a URL a member typed and studio will POST to. Refuse anything that resolves inside
 * the network — loopback, private ranges, link-local metadata — so it cannot be aimed at
 * services only studio can reach.
 */
export async function addressProblemOf(url: string): Promise<AddressProblem | null> {
  const host = new URL(url).hostname.replace(/^\[|\]$/g, '')
  if (isIP(host)) return isPrivateAddress(host) ? 'private' : null
  const addresses = await lookup(host, { all: true }).catch(() => [])
  if (addresses.length === 0) return 'unresolved'
  return addresses.some(({ address }) => isPrivateAddress(address)) ? 'private' : null
}

/** Checked again at every send: the name may point somewhere else by now. */
export async function assertPublicHost(url: string): Promise<void> {
  const problem = await addressProblemOf(url)
  if (problem === 'private') throw new DeliveryError('points inside the network', {})
  if (problem === 'unresolved') {
    throw new DeliveryError('has a host that does not resolve', { isRetryable: true })
  }
}
