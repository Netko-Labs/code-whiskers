import { afterEach, expect, test } from 'bun:test'
import { app } from '@code-whiskers/studio-api'
import { studioEnvConfig } from '@code-whiskers/studio-config'
import { createRequestHandler } from '@tanstack/react-router/ssr/server'
import { requestHandler } from '@tanstack/react-start/server'
import { VIEWER } from '@/components/console/shared/console-fixtures'
import { getRouter } from './router'

const ISSUE = '/console/issues/7f3c?org=acme-labs&scope=acme-labs%2Fcheckout'
const REMEMBERED = `/sign-in?redirect=${encodeURIComponent(ISSUE)}`

/** `/api/me` answers a member, not a visitor without a cookie. */
function signIn() {
  Object.defineProperty(app, 'handle', {
    configurable: true,
    value: async () => Response.json(VIEWER),
  })
}

const { trustedOrigins } = studioEnvConfig.auth
afterEach(() => {
  Reflect.deleteProperty(app, 'handle')
  studioEnvConfig.auth.trustedOrigins = trustedOrigins
})

/** Where the document request for `address` is sent on to. */
async function sentTo(address: string, origin = 'https://studio.test') {
  const answer = await requestHandler((request) =>
    createRequestHandler({ createRouter: getRouter, request })(() => new Response()),
  )(new Request(`${origin}${address}`), {})
  return answer.headers.get('location')
}

test('a page opened signed out is remembered by the sign-in page', async () => {
  expect(await sentTo(ISSUE)).toBe(REMEMBERED)
})

test('which leads there once somebody is signed in', async () => {
  signIn()
  expect(await sentTo(REMEMBERED)).toBe(ISSUE)
})

test('GitHub returns to BASE_URL only, so from its other addresses people sign in there', async () => {
  const home = new URL(studioEnvConfig.app.baseUrl).origin
  studioEnvConfig.auth.trustedOrigins = ['not an address', 'https://studio.test', home]

  expect(await sentTo(REMEMBERED, 'http://studio.test')).toBe(`${home}${REMEMBERED}`)
  expect(await sentTo(REMEMBERED, home)).toBeNull()
  expect(await sentTo(REMEMBERED, 'https://nobody-named.test')).toBeNull()
})
