import { expect, test } from 'bun:test'
import { renderPage } from '@/shared/render-page'
import { GuideNotes } from './guide-notes'
import type { PlatformId } from './lib'

const notesFor = (platform: PlatformId) =>
  renderPage(<GuideNotes platform={platform} onPlatform={() => {}} />)

test('OpenTelemetry says who cannot send JSON, and what to put in front of them', async () => {
  expect(await notesFor('otlp')).toMatch(/Java, \.NET, Ruby and Go logs .+ OpenTelemetry Collector/)
})

test('a browser is told that its stacks stay minified; a server has nothing to minify', async () => {
  const note = 'A minified build sends minified stacks'
  for (const platform of ['browser', 'react', 'nextjs', 'tanstack-start'] as const) {
    expect(await notesFor(platform)).toContain(note)
  }
  expect(await notesFor('go')).not.toContain(note)
})
