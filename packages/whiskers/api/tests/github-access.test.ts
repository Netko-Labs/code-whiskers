import { afterEach, beforeEach, expect, mock, spyOn, test } from 'bun:test'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import * as service from '@code-whiskers/whiskers-service'
import { githubRoutes } from '../src/routes/internal/github'

const TOKEN = 'internal-test-token'
const github = { ...whiskersEnvConfig.github }

const ask = async () => {
  const response = await githubRoutes.handle(
    new Request('http://whiskers.test/internal/github/access?account=101', {
      headers: { authorization: `Bearer ${TOKEN}` },
    }),
  )
  return { status: response.status, body: await response.json() }
}

beforeEach(() => {
  whiskersEnvConfig.app.internalToken = TOKEN
  Object.assign(whiskersEnvConfig.github, { appId: '4711', appPrivateKey: '' })
})
afterEach(() => {
  Object.assign(whiskersEnvConfig.github, github)
  mock.restore()
})

test('studio is told which variable keeps the worker from asking GitHub', async () => {
  spyOn(service, 'hasGithubApp').mockReturnValue(false)
  expect(await ask()).toEqual({
    status: 501,
    body: { error: 'set GITHUB_APP_PRIVATE_KEY_B64 on the worker' },
  })
})

test('studio is told so too when it is GitHub that turned the App away', async () => {
  spyOn(service, 'hasGithubApp').mockReturnValue(true)
  spyOn(service, 'githubAccessFor').mockRejectedValue(new Error('Bad credentials'))
  spyOn(service, 'appProblem').mockReturnValue('check GITHUB_APP_ID')
  expect(await ask()).toEqual({ status: 502, body: { error: 'check GITHUB_APP_ID' } })
})
