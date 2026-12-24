import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { Page } from './page'
import { Section } from './section'

test('text for screen readers is positioned against the page, not against the shell around it', () => {
  const html = renderToStaticMarkup(<Page>rows</Page>)
  expect(html).toMatch(/class="[^"]*\brelative\b[^"]*\boverflow-y-auto\b/)
})

test('what can be done about a section stands beside its heading, before the words under both', () => {
  const html = renderToStaticMarkup(
    <Section title="AI reviewer" description="Reads every push." actions={<a href="#test">Test</a>}>
      fields
    </Section>,
  )
  expect(html.indexOf('Test')).toBeGreaterThan(html.indexOf('AI reviewer'))
  expect(html.indexOf('Test')).toBeLessThan(html.indexOf('Reads every push.'))
})
