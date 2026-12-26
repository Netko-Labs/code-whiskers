import { expect, test } from 'bun:test'
import { notifyManager, QueryClient, QueryObserver } from '@tanstack/react-query'
import { keepFailures } from './utils'

const SILENT = new Error('the server did not answer')
const ASKED = ', asked'

function newClient(): QueryClient {
  const queryClient = new QueryClient()
  keepFailures(queryClient.getQueryCache())
  return queryClient
}

/** A page with one read, and every look it had at it: like React, once whatever changed has. */
async function openPage(queryClient: QueryClient) {
  let { promise, resolve, reject } = Promise.withResolvers<string>()
  const read = new QueryObserver(queryClient, {
    queryKey: ['issues'],
    retry: false,
    queryFn: () => promise,
  })
  const looks: string[] = []
  const look = () => {
    const { status, isFetching } = read.getCurrentResult()
    const seen = isFetching ? status + ASKED : status
    if (looks.at(-1) !== seen) looks.push(seen)
  }
  const leave = read.subscribe(notifyManager.batchCalls(look))
  look()

  /** The library tells who listens in a timer of its own, late on a busy machine. */
  const seesItAsked = async (isAsked = true) => {
    while (looks.at(-1)?.endsWith(ASKED) !== isAsked) await Bun.sleep(1)
  }
  const hear = async (answer: string | Error) => {
    const settle = answer instanceof Error ? () => reject(answer) : () => resolve(answer)
    settle()
    await seesItAsked(false)
    ;({ promise, resolve, reject } = Promise.withResolvers<string>())
  }
  const askAgain = async () => {
    void read.refetch()
    await seesItAsked()
  }
  return { read, looks, leave, hear, askAgain, seesItAsked }
}

test('a read that failed is never taken for one that still loads, until it answers', async () => {
  const { read, looks, hear, askAgain } = await openPage(newClient())
  await hear(SILENT)
  await askAgain()
  await hear(SILENT)
  await askAgain()
  await hear('issues')
  expect(looks).toEqual([
    'pending, asked',
    'error',
    'error, asked',
    'error',
    'error, asked',
    'success',
  ])
  expect(read.getCurrentResult()).toMatchObject({ data: 'issues', error: null })
})

test('also when a part that opens beside the message is what asks', async () => {
  const queryClient = newClient()
  const page = await openPage(queryClient)
  await page.hear(SILENT)
  const part = await openPage(queryClient)
  await page.seesItAsked()
  expect(page.looks).toEqual(['pending, asked', 'error', 'error, asked'])
  expect(part.looks.at(-1)).toBe('error, asked')
})

test('a page that is opened again starts over', async () => {
  const queryClient = newClient()
  const page = await openPage(queryClient)
  await page.hear(SILENT)
  page.leave()
  expect((await openPage(queryClient)).looks).toEqual(['pending, asked'])
})

test('a read that is started over does', async () => {
  const queryClient = newClient()
  const { looks, hear, seesItAsked } = await openPage(queryClient)
  await hear(SILENT)
  void queryClient.resetQueries()
  await seesItAsked()
  expect(looks).toEqual(['pending, asked', 'error', 'pending, asked'])
})

test('what was read before stays while its failure is mended', async () => {
  const { read, looks, hear, askAgain } = await openPage(newClient())
  await hear('issues')
  await askAgain()
  await hear(SILENT)
  await askAgain()
  expect(looks.slice(1)).toEqual(['success', 'success, asked', 'error', 'error, asked'])
  expect(read.getCurrentResult().data).toBe('issues')
})
