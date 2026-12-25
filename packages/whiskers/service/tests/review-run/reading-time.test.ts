import { expect, test } from 'bun:test'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import {
  allDone,
  allReviews,
  model,
  modelAsked,
  opened,
  openPull,
  sha,
  useFakeWorld,
} from './support'

useFakeWorld()

test('the time in the queue is not the time a review took', async () => {
  const { maxConcurrentReviews } = whiskersEnvConfig.review
  model.hold()
  for (let number = 1; number <= maxConcurrentReviews + 1; number += 1) {
    const pull = openPull({ number, head: sha(`${number}`) })
    await opened(pull)
  }
  await modelAsked(maxConcurrentReviews)

  const during = await allReviews()
  const waiting = during.filter(({ status }) => status === 'pending')
  expect(waiting.map(({ startedAt }) => startedAt)).toEqual([null])
  const reading = during.filter(({ status }) => status === 'running')
  expect(reading.every(({ startedAt }) => startedAt !== null)).toBe(true)

  const released = new Date()
  model.release()
  await allDone()
  const last = (await allReviews()).find(({ id }) => id === waiting[0]?.id)
  expect(last?.status).toBe('completed')
  expect(last?.startedAt?.getTime()).toBeGreaterThanOrEqual(released.getTime())
})
