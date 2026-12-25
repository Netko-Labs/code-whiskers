import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { createMemoryHistory, createRouter, RouterProvider } from '@tanstack/react-router'
import { renderToStaticMarkup } from 'react-dom/server'
import { VIEWER } from '@/components/console/shared/console-fixtures'
import { getRouter } from './router'

const {
  '/console': shell,
  '/console/overview': overview,
  '/console/services': services,
} = getRouter().routesById
const { beforeLoad } = shell.options

const broken = () => {
  throw new Error('undefined is not an object')
}

/** The whole document a member is sent, frame and all. */
async function documentAt(address: string) {
  const router = createRouter({
    ...getRouter().options,
    history: createMemoryHistory({ initialEntries: [address] }),
  })
  await router.load()
  return renderToStaticMarkup(<RouterProvider router={router} />)
}

const headingsOf = (html: string) => html.match(/(?<=<h1[^>]*>)[^<]+/g)
const tabOf = (html: string) => html.match(/<title>([^<]*)<\/title>/)?.[1]
const INBOX_LINK = 'href="/console/triage/inbox"'

beforeEach(() => {
  shell.options.beforeLoad = async () => ({ seed: { status: 'signed-in', viewer: VIEWER } })
})

afterEach(() => {
  shell.options.beforeLoad = beforeLoad
  overview.options.loader = undefined
  services.options.loader = undefined
})

describe('an address no page answers', () => {
  test('keeps the console around it, and shows which address it was', async () => {
    const html = await documentAt('/console/nope')
    expect(headingsOf(html)).toEqual(['Page not found'])
    expect(html).toContain('/console/nope')
    expect(html).toContain(INBOX_LINK)
  })

  test.each(['/console/issues/a1/b2', '/console/settings/nope', '/console/alerts/activity/nope'])(
    '%s is not taken for the page it starts like',
    async (address) => {
      const html = await documentAt(address)
      expect(headingsOf(html)).toEqual(['Page not found'])
      expect(html).toContain(`>${address}<`)
      expect(tabOf(html)).toBe('Console · CodeWhiskers')
    },
  )

  test('outside the console leads into it', async () => {
    const html = await documentAt('/nope')
    expect(headingsOf(html)).toEqual(['Page not found'])
    expect(html).toContain('href="/"')
    expect(html).not.toContain(INBOX_LINK)
  })
})

describe('a page that throws', () => {
  test('is the only thing that is gone, and can be tried again', async () => {
    overview.options.loader = broken
    const html = await documentAt('/console/overview')
    expect(headingsOf(html)).toEqual(['This page broke'])
    expect(html).toMatch(/<button[^>]*>Try again</)
    expect(html).toContain(INBOX_LINK)
    expect(html).not.toContain('undefined is not an object')
  })

  test('keeps its name in the top bar and on the tab, and is not titled twice', async () => {
    services.options.loader = broken
    const html = await documentAt('/console/services')
    expect(tabOf(html)).toBe('Services · CodeWhiskers')
    expect(headingsOf(html)).toEqual(['Services'])
    expect(html).toContain('This page broke')
  })

  test('around every page leaves one that can be loaded again', async () => {
    shell.options.beforeLoad = broken
    const html = await documentAt('/console/overview')
    expect(headingsOf(html)).toEqual(['CodeWhiskers stopped'])
    expect(html).toMatch(/<button[^>]*>Reload</)
  })
})
