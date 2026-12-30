import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { SignInPage } from './sign-in-page'

const page = (search = {}) => renderToStaticMarkup(<SignInPage search={search} />)

test('every link leads somewhere', () => {
  const links = [...page().matchAll(/<a [^>]*href="([^"]*)"/g)].map((match) => match[1])
  expect(links.length).toBeGreaterThan(0)
  for (const link of links) expect(link).toMatch(/^https:\/\//)
})

test('the crowd is a picture nobody can focus or hear', () => {
  expect(page()).toMatch(/<div aria-hidden="true"><canvas (?![^>]*tabindex)[^>]*><\/canvas><\/div>/)
})

test('the crowd comes after the box, whose ref it needs when it starts', () => {
  const html = page()
  expect(html.indexOf('<canvas')).toBeGreaterThan(html.indexOf('</main>'))
})

test('the box carries the mouse, the name and the headline, in that order', () => {
  const html = page()
  const box = html.slice(html.indexOf('<main'), html.indexOf('</main>'))
  expect(box).toMatch(/<svg.*CodeWhiskers.*<h1/s)
  const headline = box
    .match(/<h1.*<\/h1>/s)?.[0]
    .replaceAll(/<[^>]*>/g, '')
    .trim()
  expect(headline).toBe('Ship it squeaky clean.')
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
