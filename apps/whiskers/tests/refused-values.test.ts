import { expect, test } from 'bun:test'
import { app } from '@code-whiskers/whiskers-api'
import { INTERNAL_TOKEN, logged } from './setup'

const NUL = 'Text cannot hold a NUL character'
const DATE = 'The date is out of range'

/** Written as the lists write theirs, for a day no list can end on. */
const cursorAt = (day: string) =>
  Buffer.from(JSON.stringify([day, crypto.randomUUID()])).toString('base64url')

const archivedUntil = (until: string) => ({
  projectId: '7',
  issueIds: [crypto.randomUUID()],
  status: 'archived',
  archive: { mode: 'until', until },
})

const inEnvironment = (environment: string) => ({
  triggers: ['new_issue'],
  projectIds: ['7'],
  environment,
  minLevel: null,
  release: null,
  threshold: 1,
  windowMinutes: 5,
  actionIntervalMinutes: 30,
  owner: 'acme',
})

test.each([
  ['POST', '/v1/projects', { name: 'a\0b' }, NUL],
  ['POST', '/internal/alerts/preview', inEnvironment('prod\0'), NUL],
  ['GET', '/v1/reviews/pr/acme/shop%00/7', undefined, NUL],
  ['GET', `/v1/issues?cursor=${cursorAt('0000-01-01T00:00:00.000Z')}`, undefined, DATE],
  ['GET', `/v1/releases?cursor=${cursorAt('+275760-09-13T00:00:00.000Z')}`, undefined, DATE],
  ['GET', `/v1/releases?cursor=${cursorAt('-000001-01-01T00:00:00.000Z')}`, undefined, DATE],
  ['POST', '/internal/issues/lifecycle', archivedUntil('+275760-09-13T00:00:00.000Z'), DATE],
])(
  'what no column holds is refused with its reason, and is no fault: %s %s',
  async (method, path, body, error) => {
    logged.length = 0
    const answer = await app.handle(
      new Request(`http://whiskers.test${path}`, {
        method,
        headers: { authorization: `Bearer ${INTERNAL_TOKEN}`, 'content-type': 'application/json' },
        ...(body && { body: JSON.stringify(body) }),
      }),
    )
    expect(answer.status).toBe(422)
    expect(await answer.json()).toEqual({ error })
    // Reviews other files started may still be logging here.
    const messages = logged.map(({ message }) => message)
    expect(messages).toContain('a value was sent that no column holds')
    expect(messages).not.toContain('whiskers error')
  },
)
