import { describe, expect, test } from 'bun:test'
import {
  addressProblemOf,
  isPrivateAddress,
  publicAddressesOf,
} from '../src/integrations/address-guard'

describe('isPrivateAddress', () => {
  test('private, loopback and metadata ranges are refused', () => {
    for (const ip of [
      '10.1.2.3',
      '127.0.0.1',
      '169.254.169.254',
      '172.20.0.5',
      '192.168.1.1',
      '100.64.0.1',
      '192.0.0.192',
      '198.18.0.1',
      '224.0.0.1',
      '255.255.255.255',
      '::1',
      'fd00::1',
      'fe80::1%en0',
      '2606:4700::1111%en0',
      'febf::1',
      'ff02::1',
      '::ffff:127.0.0.1',
    ]) {
      expect(isPrivateAddress(ip)).toBe(true)
    }
  })

  test('public addresses pass', () => {
    for (const ip of ['8.8.8.8', '172.32.0.1', '192.0.1.1', '2606:4700::1111', '::ffff:8.8.8.8']) {
      expect(isPrivateAddress(ip)).toBe(false)
    }
  })

  test('an address that wraps another is judged by the one inside', () => {
    for (const inside of ['127.0.0.1', '10.1.2.3', '169.254.169.254', '192.168.1.1', '224.0.0.1']) {
      expect(isPrivateAddress(`64:ff9b::${inside}`)).toBe(true)
    }
    for (const ip of ['2002:7f00:1::1', '2002:a9fe:a9fe::', '2002:c0a8:101::8', '64:ff9b:1::1']) {
      expect(isPrivateAddress(ip)).toBe(true)
    }
    for (const ip of ['64:ff9b::8.8.8.8', '64:ff9b::ac20:1', '2002:808:808::1']) {
      expect(isPrivateAddress(ip)).toBe(false)
    }
  })

  test('what is not an address is not taken for a public one', () => {
    expect(isPrivateAddress('nowhere')).toBe(true)
  })
})

describe('addressProblemOf', () => {
  test('an address is the same address however the URL spells it', async () => {
    const hosts = ['2130706433', '0x7f.1', '[::ffff:127.0.0.1]', '[::ffff:a9fe:a9fe]', '[::7f00:1]']
    for (const host of hosts) {
      expect(await addressProblemOf(`https://${host}/hook`)).toBe('private')
    }
    expect(await addressProblemOf('https://[::ffff:8.8.8.8]/hook')).toBeNull()
  })
})

describe('publicAddressesOf', () => {
  test('a literal private IP is refused without a lookup', async () => {
    await expect(publicAddressesOf('https://169.254.169.254/latest/meta-data')).rejects.toThrow()
    await expect(publicAddressesOf('https://[::1]/hook')).rejects.toThrow()
  })

  test('localhost resolves inward and is refused', async () => {
    await expect(publicAddressesOf('https://localhost/hook')).rejects.toThrow()
  })

  test('an address in the URL is the one to send to', async () => {
    expect(await publicAddressesOf('https://8.8.8.8/hook')).toEqual(['8.8.8.8'])
    expect(await publicAddressesOf('https://[2606:4700::1111]:8443/hook')).toEqual([
      '2606:4700::1111',
    ])
  })
})
