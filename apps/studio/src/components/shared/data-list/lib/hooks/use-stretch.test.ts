import { expect, test } from 'bun:test'
import { walkHook } from '@/shared/walk-hook'
import { useStretch } from './use-stretch'

const showMore = ({ showMore: press }: ReturnType<typeof useStretch>) => press()

test('each press brings the next stretch, until all of it is there', () => {
  const list = () => useStretch(612)
  expect(walkHook(list)).toMatchObject({ limit: 250, hasMore: true })
  expect(walkHook(list, showMore)).toMatchObject({ limit: 500, hasMore: true })
  expect(walkHook(list, showMore, showMore)).toMatchObject({ limit: 750, hasMore: false })
})

test('two presses before the list is drawn again bring two stretches', () => {
  const twice = (stretch: ReturnType<typeof useStretch>) => {
    showMore(stretch)
    showMore(stretch)
  }
  expect(walkHook(() => useStretch(612), twice).limit).toBe(750)
})

test('a list that fits has nothing more to show', () => {
  expect(walkHook(() => useStretch(250)).hasMore).toBe(false)
  expect(walkHook(() => useStretch(251)).hasMore).toBe(true)
})
