import { describe, expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { setupStepsOf } from './lib'
import { SetupStepLink } from './setup-step-link'

const drawings = (html: string) => html.match(/<svg/g)?.length

describe('SetupStepLink', () => {
  const [install] = setupStepsOf({ organizations: 0 })

  test('a step with nowhere to go yet has its ring and no arrow to follow', () => {
    const html = install ? renderToStaticMarkup(<SetupStepLink step={install} />) : ''
    expect(html).toContain('Install the GitHub App')
    expect(html).toContain('To do')
    expect(drawings(html)).toBe(1)
  })

  test('a step that could not be checked says so', () => {
    const unknown = install && { ...install, isKnown: false }
    expect(unknown && renderToStaticMarkup(<SetupStepLink step={unknown} />)).toContain(
      'Not checked',
    )
  })
})
