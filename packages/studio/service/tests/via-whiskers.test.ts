import { afterAll, afterEach, beforeEach, describe, expect, spyOn, test } from 'bun:test'
import { studioEnvConfig } from '@code-whiskers/studio-config'
import { GithubUnasked } from '../src/github'
import { fetchSnapshotViaWhiskers, isOauthAppRefusal } from '../src/github/via-whiskers'
import { WHISKERS_REFUSED_TOKEN } from '../src/whiskers'

describe('isOauthAppRefusal', () => {
  test('the 403 GitHub sends an OAuth App token for /user/installations', () => {
    expect(
      isOauthAppRefusal({
        status: 403,
        message:
          'You must authenticate with an access token authorized to a GitHub App in order to list installations',
      }),
    ).toBe(true)
  })

  test('any other failure is not a reason to ask the worker', () => {
    expect(isOauthAppRefusal({ status: 403, message: 'API rate limit exceeded' })).toBe(false)
    expect(isOauthAppRefusal({ status: 401, message: 'Bad credentials' })).toBe(false)
  })
})

describe('a worker that could not ask GitHub', () => {
  const worker = { ...studioEnvConfig.whiskers }
  const fetched = spyOn(globalThis, 'fetch')
  const answers = (respond: () => Response | Promise<Response>) =>
    fetched.mockImplementation((async () => respond()) as unknown as typeof fetch)
  const reasonGiven = async () => {
    const failure = await fetchSnapshotViaWhiskers(101).catch((error: Error) => error)
    return failure instanceof GithubUnasked ? failure.message : null
  }

  beforeEach(() => {
    studioEnvConfig.whiskers.internalToken = 'internal-token'
  })
  afterEach(() => fetched.mockReset())
  afterAll(() => {
    Object.assign(studioEnvConfig.whiskers, worker)
    fetched.mockRestore()
  })

  test.each([501, 502])('is heard in its own words (%i)', async (status) => {
    answers(() => Response.json({ error: 'set GITHUB_APP_ID on the worker' }, { status }))
    expect(await reasonGiven()).toBe('set GITHUB_APP_ID on the worker.')
  })

  test('is told apart from one that is away and one that has another token', async () => {
    answers(() => Promise.reject(new TypeError('Unable to connect')))
    expect(await reasonGiven()).toStartWith('Whiskers is not answering')
    answers(() => Response.json({ error: 'unauthorized' }, { status: 401 }))
    expect(await reasonGiven()).toBe(`${WHISKERS_REFUSED_TOKEN}.`)
    studioEnvConfig.whiskers.internalToken = ''
    expect(await reasonGiven()).toContain('INTERNAL_TOKEN')
  })

  test('is a plain failure when it does not say why', async () => {
    answers(() => new Response('Internal Server Error', { status: 500 }))
    await expect(fetchSnapshotViaWhiskers(101)).rejects.toThrow('worker answered 500')
    expect(await reasonGiven()).toBeNull()
  })
})
