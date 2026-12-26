import { expect, test } from 'bun:test'
import { type AnyRouter, useRouter } from '@tanstack/react-router'
import { renderPage } from '@/shared/render-page'
import { useOpenItem } from './use-open-item'
import { useUncover } from './use-uncover'

/** Without a browser the router navigates nowhere: this puts the address where a browser would. */
function letNavigate(router: AnyRouter) {
  router.navigate = async (options) => {
    const { publicHref, state } = router.buildLocation(options as never)
    router.history[options.replace ? 'replace' : 'push'](publicHref, state)
  }
}

/** The inbox of a phone at an address: what its rows, its arrows and its way back do. */
async function phoneAt(search: string) {
  const held: { router: AnyRouter; showNext: (id: string) => void; uncover: () => void }[] = []
  function Probe() {
    held.push({ router: useRouter(), showNext: useOpenItem(), uncover: useUncover() })
    return null
  }
  await renderPage(<Probe />, { search })
  const [phone] = held
  if (!phone) throw new Error('the page did not render')
  const { history } = phone.router
  letNavigate(phone.router)
  const after = async (act: () => void) => {
    act()
    await phone.router.load()
    return [history.location.href, history.length]
  }
  return {
    openRow: (id: string) =>
      after(() => history.push(`/${search}&sel=${id}`, { isOverList: true })),
    showNext: (id: string) => after(() => phone.showNext(id)),
    uncover: () => after(phone.uncover),
  }
}

test('however many items were read, the list is there once for the Back of the phone', async () => {
  const phone = await phoneAt('?filter=errors')
  for (const id of ['a', 'b', 'c']) {
    expect(await phone.openRow(id)).toEqual([`/?filter=errors&sel=${id}`, 2])
    expect(await phone.showNext('z')).toEqual(['/?filter=errors&sel=z', 2])
    expect(await phone.uncover()).toEqual(['/?filter=errors', 2])
  }
})

test('an item that a link opened has no list before it, so the list takes its place', async () => {
  const phone = await phoneAt('?filter=errors&sel=a')
  expect(await phone.uncover()).toEqual(['/?filter=errors', 1])
})

test('correcting the open item leaves the transition back to the list alone', async () => {
  const changes: unknown[] = []
  function Probe() {
    const router = useRouter()
    const show = useOpenItem()
    router.navigate = async (options) => {
      changes.push(options.viewTransition)
    }
    show('next')
    show(undefined)
    return null
  }
  await renderPage(<Probe />, { search: '?sel=resolved' })
  expect(changes).toEqual([false, false])
})
