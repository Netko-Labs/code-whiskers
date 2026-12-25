import { describe, expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { renderPage } from '@/shared/render-page'
import { type SetupStep, setupStepsOf } from './lib'
import { SetupStepLink } from './setup-step-link'

const INSTALL_URL = 'https://github.com/apps/example/installations/new'
const [CONNECT] = setupStepsOf({ organizations: [], repositories: 0, installUrl: INSTALL_URL })

const draw = (patch: Partial<SetupStep> = {}, hasDetail = false) =>
  CONNECT
    ? renderToStaticMarkup(<SetupStepLink step={{ ...CONNECT, ...patch }} hasDetail={hasDetail} />)
    : ''

describe('SetupStepLink', () => {
  test('a step to do leads to where it gets done, and says what to do where there is room', () => {
    expect(draw()).toContain(`href="${INSTALL_URL}"`)
    expect(draw()).toContain('To do')
    expect(draw()).not.toContain('Install the App')
    expect(draw({}, true)).toContain('Install the App')
  })

  test('only a step that leaves CodeWhiskers has the arrow that says so', async () => {
    expect(draw()).toContain('tabler-icon-arrow-up-right')
    const [, reviewer] = setupStepsOf({})
    if (!reviewer) throw new Error('no reviewer step')
    const html = await renderPage(<SetupStepLink step={{ ...reviewer, isKnown: true }} />)
    expect(html).toContain('tabler-icon-arrow-right')
    expect(html).not.toContain('tabler-icon-arrow-up-right')
  })

  test('a step that is done leads nowhere', () => {
    expect(draw({ isDone: true })).toContain('Done')
    expect(draw({ isDone: true }, true)).not.toContain('href=')
  })

  test('a step nobody could check is not one to do, and says so where everyone reads it', () => {
    const html = draw({ isKnown: false }, true)
    expect(html).toContain('>not checked<')
    expect(html).not.toContain('To do')
    expect(html).not.toContain('href=')
  })
})
