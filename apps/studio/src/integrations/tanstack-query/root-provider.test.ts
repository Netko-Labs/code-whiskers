import { afterEach, expect, test } from 'bun:test'
import { onlineManager, QueryObserver } from '@tanstack/react-query'
import { getContext } from './root-provider'

const lost = () => Promise.reject(new TypeError('Failed to fetch'))
/** What it came to, or that it still says nothing. */
const outcome = (asked: Promise<unknown>) =>
  Promise.race([asked.catch((error: Error) => error.message), Bun.sleep(50).then(() => 'silent')])

afterEach(() => onlineManager.setOnline(true))

test('a page whose read failed does not go back to loading while it is asked again', async () => {
  const { queryClient } = getContext()
  const read = new QueryObserver(queryClient, { queryKey: ['a list'], queryFn: lost, retry: false })
  read.subscribe(() => {})
  await Bun.sleep(1)
  void read.refetch()
  expect(read.getCurrentResult()).toMatchObject({
    isFetching: true,
    isPending: false,
    isError: true,
  })
})

test('without a network a page and a change say that nobody answered', async () => {
  const { queryClient } = getContext()
  onlineManager.setOnline(false)

  const read = queryClient.fetchQuery({ queryKey: ['a page'], queryFn: lost })
  expect(await outcome(read)).toBe('Failed to fetch')
  const change = queryClient.getMutationCache().build(queryClient, { mutationFn: lost })
  expect(await outcome(change.execute(undefined))).toBe('Failed to fetch')
})
