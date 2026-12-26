import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { SignInPage } from './sign-in-page'

const page = (search = {}) => renderToStaticMarkup(<SignInPage search={search} />)
const figure = (html: string) => html.slice(html.indexOf('<figure'), html.indexOf('</figure>'))

test('every link leads somewhere', () => {
  const links = [...page().matchAll(/<a [^>]*href="([^"]*)"/g)].map((match) => match[1])
  expect(links.length).toBeGreaterThan(0)
  for (const link of links) expect(link).toMatch(/^https:\/\//)
})

test('the picture is an example nobody can press, focus or hear', () => {
  const picture = figure(page())
  expect(picture).toMatch(/^<figure[^>]*aria-hidden="true"/)
  expect(picture).toMatch(/^<figure[^>]*inert/)
  expect(picture).toContain('An example')
  expect(picture).not.toMatch(/<(a|button|input)\b|tabindex/i)
})

test('who was in the middle of something hears that the session ended, and that they get back', () => {
  const ended = 'Your session ended. Sign in to go on where you were.'
  expect(page({ redirect: '/console/issues/42' })).not.toContain(ended)
  expect(page({ redirect: '/console/issues/42', ended: true })).toContain(ended)
  expect(page({ ended: true, error: 'access_denied' })).not.toContain(ended)
})

test('a cancelled sign-in is said where the button is', () => {
  expect(page()).not.toContain('cancelled')
  expect(page({ error: 'access_denied' })).toContain('You cancelled on GitHub.')
})
