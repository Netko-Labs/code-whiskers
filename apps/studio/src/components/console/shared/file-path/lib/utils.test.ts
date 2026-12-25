import { expect, test } from 'bun:test'
import { splitPath } from './utils'

test('the file name is what follows the last separator, whatever the system writes', () => {
  expect(splitPath('/app/src/orders.mjs')).toEqual({
    directory: '/app/src/',
    name: 'orders.mjs',
  })
  expect(splitPath('https://shop.dev/assets/index-Bk.js').name).toBe('index-Bk.js')
  expect(splitPath('C:\\app\\Orders.cs').name).toBe('Orders.cs')
  expect(splitPath('worker.py')).toEqual({ directory: '', name: 'worker.py' })
})
