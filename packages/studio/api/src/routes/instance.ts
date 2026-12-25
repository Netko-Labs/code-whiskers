import { studioEnvConfig } from '@code-whiskers/studio-config'
import {
  InstanceSettingsSchema,
  LimitsUpdateSchema,
  ModelCatalogQuerySchema,
  ReviewerCredentialSchema,
  ReviewerSettingsUpdateSchema,
} from '@code-whiskers/studio-domain'
import {
  getInstanceSettings,
  getLimits,
  getModelCatalog,
  getReviewerSettings,
  getStudioStorage,
  probeWhiskers,
  reviewerInWhiskers,
  setReviewerCredential,
  testReviewerInWhiskers,
  updateInstanceSettings,
  updateLimits,
  updateReviewerSettings,
} from '@code-whiskers/studio-service'
import { Elysia } from 'elysia'
import { authPlugin } from '../setup'
import { allowSlowAnswer } from '../shared'

const { appSlug } = studioEnvConfig.github
const { release, environment } = studioEnvConfig.observability

export const instanceRoutes = new Elysia({ name: 'instance', prefix: '/instance' })
  .use(authPlugin)
  // (￣ω￣) what this instance is called and which App to install — a newcomer needs both
  .get('', { auth: true }, async () => ({
    ...(await getInstanceSettings()),
    baseUrl: studioEnvConfig.app.baseUrl,
    release,
    environment,
    githubApp: {
      slug: appSlug,
      url: `https://github.com/apps/${appSlug}`,
      installUrl: `https://github.com/apps/${appSlug}/installations/new`,
    },
  }))
  // (｀・ω・´) rename it — anyone who can read the worker's data runs the instance
  .patch('', { member: true, body: InstanceSettingsSchema }, ({ body, user }) =>
    updateInstanceSettings(user.id, body),
  )
  // (・・ )? is the worker answering
  .get('/health', { member: true }, () => probeWhiskers())
  // (￣ー￣) studio's side of the storage picture; whiskers answers /v1/instance for its own
  .get('/storage', { member: true }, () => getStudioStorage())
  // (￣～￣) how many reviews at once, how long things are kept, and what a project may send
  .get('/limits', { member: true }, () => getLimits())
  .patch('/limits', { member: true, body: LimitsUpdateSchema }, ({ body, user }) =>
    updateLimits(user.id, body),
  )
  // (・ω・) which AI reviewer the worker runs; credentials as presence flags only
  .get('/reviewer', { member: true }, async ({ status }) => {
    const reviewer = await reviewerInWhiskers()
    return (
      reviewer ?? status(502, 'Whiskers did not answer — check WHISKERS_URL and INTERNAL_TOKEN')
    )
  })
  // (｀・ω・´) one tiny review through it — it spends a few tokens
  .post('/reviewer/test', { member: true }, async ({ request, status }) => {
    allowSlowAnswer(request)
    const result = await testReviewerInWhiskers()
    return result ?? status(502, 'Whiskers did not answer — check WHISKERS_URL and INTERNAL_TOKEN')
  })
  // (・ω・) the reviewer's knobs and which keys are stored — a key's value never comes back
  .get('/reviewer/settings', { member: true }, () => getReviewerSettings())
  .patch(
    '/reviewer/settings',
    { member: true, body: ReviewerSettingsUpdateSchema },
    ({ body, user }) => updateReviewerSettings(user.id, body),
  )
  // (・∀・) models.dev's list for one provider, so a model id is picked rather than recalled
  .get('/reviewer/models', { member: true, query: ModelCatalogQuerySchema }, async ({ query }) => ({
    models: await getModelCatalog(query.provider),
  }))
  // (｀・ω・´) write-only: store, replace or remove one key
  .put(
    '/reviewer/credentials',
    { member: true, body: ReviewerCredentialSchema },
    ({ body, user }) => setReviewerCredential(user.id, body),
  )
