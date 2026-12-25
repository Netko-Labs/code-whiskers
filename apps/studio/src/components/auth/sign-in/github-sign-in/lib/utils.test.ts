import { expect, test } from 'bun:test'
import { failureText, signInRequest, startFailureText } from './utils'

test('someone who left for another account is asked by GitHub which one, and still gets where they were going', () => {
  const back = '/sign-in?redirect=%2Fconsole%2Fissues%2F42'
  expect(signInRequest({ redirect: '/console/issues/42', error: 'access_denied' })).toEqual({
    provider: 'github',
    callbackURL: back,
    errorCallbackURL: back,
  })
  expect(signInRequest({ redirect: '/console/issues/42', account: 'other' })).toEqual({
    provider: 'github',
    callbackURL: `${back}&account=other`,
    errorCallbackURL: `${back}&account=other`,
    additionalParams: { prompt: 'select_account' },
  })
})

test('a server without its GitHub client says what to set, not to try again', () => {
  expect(startFailureText('PROVIDER_NOT_FOUND')).toContain('GITHUB_CLIENT_ID')
  expect(startFailureText('PROVIDER_NOT_FOUND')).not.toContain('Try again')
  expect(startFailureText()).toContain('Try again')
})

test('a sign-in that did not finish is told in words, never in its code', () => {
  expect(failureText(undefined)).toBeNull()
  expect(failureText('access_denied')).toContain('cancelled')
  expect(failureText('state_mismatch')).toContain('Start again')
  expect(failureText('invalid_code')).toContain('Start again')
  for (const code of ['unable_to_get_user_info', '<img src=x>']) {
    expect(failureText(code)).toBe('GitHub did not finish signing you in. Try again in a moment.')
  }
})
