import { expect, test } from 'bun:test'
import { Elysia } from 'elysia'
import { insightRoutes } from '../src/routes/insights'
import { issueRoutes } from '../src/routes/issues'
import { projectRoutes } from '../src/routes/projects'
import { releaseRoutes } from '../src/routes/releases'
import { reviewRoutes } from '../src/routes/reviews'

const app = new Elysia()
  .use(insightRoutes)
  .use(issueRoutes)
  .use(projectRoutes)
  .use(releaseRoutes)
  .use(reviewRoutes)

const RELEASE = 'projectId=7&version=1%00'

test.each([
  ['GET', '/v1/issues?q=a%00b'],
  ['GET', '/v1/issues?environment=%00'],
  ['GET', '/v1/issues?release=%00'],
  ['GET', '/v1/overview?repository=%00'],
  ['GET', '/v1/hotspots/findings?repository=acme/shop&directory=src%00'],
  ['GET', '/v1/overview?owner=%00'],
  ['GET', '/v1/pull-requests?q=a%00b'],
  ['GET', '/v1/pull-requests?owner=%00'],
  ['GET', '/v1/pull-requests?author=%00'],
  ['GET', '/v1/releases?q=%00'],
  ['GET', '/v1/releases?environment=prod,%00'],
  ['GET', '/v1/releases/detail?projectId=%00&version=1'],
  ['GET', `/v1/releases/detail?${RELEASE}`],
  ['GET', `/v1/releases/deploys?${RELEASE}`],
  ['GET', `/v1/releases/issues?${RELEASE}&list=new`],
  ['GET', '/v1/projects/%00'],
  ['PATCH', '/v1/projects/%00'],
  ['DELETE', '/v1/projects/%00'],
  ['POST', '/v1/projects/%00/repository'],
  ['POST', '/v1/projects/%00/test-event'],
  ['POST', '/v1/projects/%00/keys'],
])(
  'what Postgres takes in no question is a bad request, not a failed one: %s %s',
  async (method, path) => {
    const body = { name: 'web', repository: null, label: 'ci' }
    const asked = new Request(`http://whiskers.test${path}`, {
      method,
      headers: { 'content-type': 'application/json' },
      ...(method !== 'GET' && { body: JSON.stringify(body) }),
    })
    expect((await app.handle(asked)).status).toBe(422)
  },
)
