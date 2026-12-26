import { expect, test } from 'bun:test'
import { whiskersReleasesQuery } from '@/integrations/whiskers'
import { renderPage } from '@/shared/render-page'
import { IssueListToolbar } from './issue-list-toolbar'

const short = 'shop@1.0.0+abcdef1'
const first = short + '2'.repeat(33)
const second = short + '3'.repeat(33)

const toolbar = (release: string, releases: string[]) =>
  renderPage(<IssueListToolbar kind="issues" search={{ release }} update={() => undefined} />, {
    seed(client) {
      client.setQueryData(
        whiskersReleasesQuery().queryKey,
        releases.map(
          (release) =>
            ({
              release,
              lastSeen: new Date(),
              environments: [],
            }) as never,
        ),
      )
    },
  })

test('the Release filter spells out both lookalikes, including one picked by a link', async () => {
  const both = await toolbar(first, [first, second])
  expect(both).toContain(`aria-label="Release: ${first}"`)
  expect(both).toContain(`title="${first}"`)
  expect(await toolbar(second, [first])).toContain(`aria-label="Release: ${second}"`)
  const unique = await toolbar(first, [first])
  expect(unique).toContain(`aria-label="Release: ${short}"`)
  expect(unique).toContain(`title="${first}"`)
})
