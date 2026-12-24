import { describe, expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { Prose } from './prose'

const SIZE = 100_000
const fill = (part: string) => part.repeat(Math.ceil(SIZE / part.length))

/** Text whose cost used to grow with the square of its length, or could in a parser like this. */
const HOSTILE = {
  'runs of backticks, each longer': Array.from({ length: 446 }, (_, at) => '`'.repeat(at + 1)).join(
    'a',
  ),
  'marks nobody closes': fill('**a *b ~~c [d ![e _f '),
  'brackets in brackets': fill('['),
  'links in links': `${fill('[')}${'](https://x.dev)'.repeat(2_000)}`,
  'a URL of parentheses': `https://x.dev/${fill(')')}`,
  'a line of tildes and a tick': `${fill('~')}\``,
  'a rule that is not one': `a|b\n${fill('-')}x`,
  'quotes in quotes': fill('>'),
  'lists in lists': Array.from({ length: 400 }, (_, at) => `${' '.repeat(at * 2)}- a`).join('\n'),
}

describe('words from a stranger', () => {
  test('cannot run, load or frame anything', () => {
    const html = renderToStaticMarkup(
      <Prose>
        {[
          '<img src=x onerror=alert(1)><script>alert(1)</script>',
          '![pixel](https://x.dev/p.png) [run](javascript:alert(1)) [data](data:text/html,x)',
          '[quote](https://x.dev/"onmouseover="alert(1))',
          '`<b>` and **<iframe src=https://x.dev>**',
        ].join('\n\n')}
      </Prose>,
    )
    expect(html).not.toMatch(/<(?:img|script|iframe|b)\b/)
    expect(html).not.toMatch(/<[^>]* on\w+=/)
    expect([...html.matchAll(/href="([^"]*)"/g)].map(([, href]) => href)).toEqual([
      'https://x.dev/p.png',
      'https://x.dev/&quot;onmouseover=&quot;alert(1)',
      'https://x.dev',
    ])
  })

  test('open beside the console and tell the site nothing about it', () => {
    expect(renderToStaticMarkup(<Prose>{'[a](https://x.dev)'}</Prose>)).toContain(
      '<a href="https://x.dev" target="_blank" rel="noreferrer"',
    )
  })

  test('add no heading to the page they land in', () => {
    expect(renderToStaticMarkup(<Prose>{'# Title\n\n## More'}</Prose>)).not.toMatch(/<h\d/)
  })

  test('keep the number their steps started at', () => {
    expect(renderToStaticMarkup(<Prose>{'2. then'}</Prose>)).toContain('<ol start="2"')
  })

  for (const [name, words] of Object.entries(HOSTILE)) {
    test(`100 KB of ${name} is drawn within a second`, () => {
      const startedAt = performance.now()
      const html = renderToStaticMarkup(<Prose>{words}</Prose>)
      expect(performance.now() - startedAt).toBeLessThan(1_000)
      expect(html.length).toBeGreaterThan(0)
    })
  }
})
