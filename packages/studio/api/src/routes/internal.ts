import { timingSafeEqual } from 'node:crypto'
import { studioEnvConfig } from '@code-whiskers/studio-config'
import {
  AccountNamesBodySchema,
  AlertFireSchema,
  AlertsEvaluatedSchema,
  FindingDismissSchema,
  IdParamSchema,
  InstallationIdParamSchema,
  InstallationRemovedSchema,
  InstallationSeenSchema,
  IssueTransitionBodySchema,
  MemoryContextQuerySchema,
  MemoryLearnSchema,
  MemoryUsedSchema,
  ProjectCreatedBodySchema,
  ProjectDeletedBodySchema,
  RealtimeEventsSchema,
  RepositorySettingsQuerySchema,
  SuppressionsQuerySchema,
} from '@code-whiskers/studio-domain'
import {
  acceptIssueTransition,
  createDefaultRules,
  dismissFinding,
  fireAlertRule,
  forgetInstallation,
  forgetProject,
  getEvaluableRules,
  getInstallationStanding,
  getMemoryForRepository,
  getRepositorySlug,
  getRepositoryWatch,
  getReviewerSecrets,
  getSuppressions,
  learnMemoryNote,
  markMemoryUsed,
  markRulesEvaluated,
  quietAlertRule,
  realtimeBus,
  seeInstallation,
  takeNames,
} from '@code-whiskers/studio-service'
import { Elysia } from 'elysia'

/**
 * The whiskers → studio direction. Studio fronts the public hostname, so this
 * surface is reachable from the internet and needs real auth rather than
 * network trust: the token both apps share, as studio sends it the other way.
 *
 * An unset token leaves the surface closed rather than open.
 */
function authorized(header: string | undefined): boolean {
  const token = studioEnvConfig.whiskers.internalToken
  if (!token) return false
  const expected = Buffer.from(`Bearer ${token}`)
  const provided = Buffer.from(header ?? '')
  // Byte lengths, not string lengths: timingSafeEqual throws when they differ.
  return provided.length === expected.length && timingSafeEqual(provided, expected)
}

export const internalRoutes = new Elysia({ name: 'internal', prefix: '/internal' })
  // (ﾉ´ヮ`)ﾉ*: whiskers changed something; open consoles refetch it
  .post('/events', { body: RealtimeEventsSchema }, ({ headers, body, status }) => {
    if (!authorized(headers.authorization)) return status(401, 'Unauthorized')
    realtimeBus.publish(body.topics)
    return { ok: true }
  })
  // (・・ )? may the worker act on what this installation's webhooks say?
  .get('/installation', { query: InstallationIdParamSchema }, ({ headers, query, status }) => {
    if (!authorized(headers.authorization)) return status(401, 'Unauthorized')
    return getInstallationStanding(query.id)
  })
  // (=^･ω･^=) GitHub named an installation nobody here has heard of; a member decides about it
  .post('/installations', { body: InstallationSeenSchema }, async ({ headers, body, status }) => {
    if (!authorized(headers.authorization)) return status(401, 'Unauthorized')
    await seeInstallation(body)
    return { ok: true }
  })
  .post(
    '/installations/removed',
    { body: InstallationRemovedSchema },
    async ({ headers, body, status }) => {
      if (!authorized(headers.authorization)) return status(401, 'Unauthorized')
      await forgetInstallation(body.installationId)
      return { ok: true }
    },
  )
  // (・o・) GitHub calls repositories, or their account, otherwise than studio does
  .post(
    '/repositories/renamed',
    { body: AccountNamesBodySchema },
    async ({ headers, body, status }) => {
      if (!authorized(headers.authorization)) return status(401, 'Unauthorized')
      await takeNames(body.accounts)
      return { ok: true }
    },
  )
  // (ﾟДﾟ;) ingest reopened an issue a human had resolved or archived
  .post(
    '/issues/transition',
    { body: IssueTransitionBodySchema },
    async ({ headers, body, status }) => {
      if (!authorized(headers.authorization)) return status(401, 'Unauthorized')
      await acceptIssueTransition(body)
      return { ok: true }
    },
  )
  // (ノ°▽°)ノ a project was created or moved in whiskers; its owner gets the default alert rule
  .post(
    '/projects/created',
    { body: ProjectCreatedBodySchema },
    async ({ headers, body, status }) => {
      if (!authorized(headers.authorization)) return status(401, 'Unauthorized')
      return { created: await createDefaultRules(body) }
    },
  )
  // (︶︹︺) a project was deleted in whiskers; its triage rows and alert rules follow it
  .post(
    '/projects/deleted',
    { body: ProjectDeletedBodySchema },
    async ({ headers, body, status }) => {
      if (!authorized(headers.authorization)) return status(401, 'Unauthorized')
      await forgetProject(body.projectId)
      realtimeBus.publish(['issues', 'triage', 'alerts'])
      return { ok: true }
    },
  )
  // ʕ·ᴥ·ʔ what has a human already argued with on this repo?
  .get(
    '/suppressions',
    { query: SuppressionsQuerySchema },
    async ({ headers, query, set, status }) => {
      if (!authorized(headers.authorization)) return status(401, 'Unauthorized')
      const scope = await getRepositorySlug(query.scope, query.repositoryId)
      const { suppressions, next } = await getSuppressions(scope, query.after)
      // Headers, not a wrapper object: an older whiskers reads a bare array, and does not read on.
      if (next) {
        set.headers['x-suppressions-next'] = next
        set.headers['x-suppressions-truncated'] = 'true'
      }
      return suppressions
    },
  )
  // (￣ー￣)ゞ an insider said `@code-whiskers ignore` on one of the reviewer's threads
  .post('/findings/dismiss', { body: FindingDismissSchema }, async ({ headers, body, status }) => {
    if (!authorized(headers.authorization)) return status(401, 'Unauthorized')
    const repo = await getRepositorySlug(body.repo, body.repositoryId)
    const dismissal = await dismissFinding({ ...body, repo })
    if (!dismissal) return status(404, 'Not found')
    if (dismissal === 'brought-back') return status(409, 'Brought back since')
    if (dismissal.noteId) realtimeBus.publish(['memory'])
    return { ok: true, ...dismissal }
  })
  // (｀・ω・´) what the reviewer should know about this repo, best match for the PR first
  .get('/memory', { query: MemoryContextQuerySchema }, async ({ headers, query, status }) => {
    if (!authorized(headers.authorization)) return status(401, 'Unauthorized')
    const repo = await getRepositorySlug(query.repo, query.repositoryId)
    return await getMemoryForRepository(repo, query.q)
  })
  // (・∀・) the reviewer learned something; it applies now, a human audits it later
  .post('/memory', { body: MemoryLearnSchema }, async ({ headers, body, status }) => {
    if (!authorized(headers.authorization)) return status(401, 'Unauthorized')
    const repo = await getRepositorySlug(body.repo, body.repositoryId)
    const note = await learnMemoryNote({ ...body, repo })
    if (!note) return status(404, 'Unknown repository')
    realtimeBus.publish(['memory'])
    return note
  })
  .post('/memory/used', { body: MemoryUsedSchema }, async ({ headers, body, status }) => {
    if (!authorized(headers.authorization)) return status(401, 'Unauthorized')
    await markMemoryUsed(body.ids)
    return { ok: true }
  })
  // (ﾟДﾟ;) the conditions to evaluate — never where they are delivered
  .get('/alert-rules', ({ headers, status }) => {
    if (!authorized(headers.authorization)) return status(401, 'Unauthorized')
    return getEvaluableRules()
  })
  // (ﾟДﾟ;) a condition held: studio records it, answers, then delivers — whiskers sees no URL
  .post(
    '/alert-rules/:id/fire',
    { params: IdParamSchema, body: AlertFireSchema },
    async ({ headers, params, body, status }) => {
      if (!authorized(headers.authorization)) return status(401, 'Unauthorized')
      const result = await fireAlertRule(params.id, body)
      if (!result) return status(404, 'Not found')
      return result
    },
  )
  // (￣ー￣) the pass finished; event triggers look back to here next time
  .post(
    '/alert-rules/evaluated',
    { body: AlertsEvaluatedSchema },
    async ({ headers, body, status }) => {
      if (!authorized(headers.authorization)) return status(401, 'Unauthorized')
      await markRulesEvaluated(body)
      return { ok: true }
    },
  )
  .post(
    '/alert-rules/:id/quiet',
    { params: IdParamSchema },
    async ({ headers, params, status }) => {
      if (!authorized(headers.authorization)) return status(401, 'Unauthorized')
      await quietAlertRule(params.id)
      return { ok: true }
    },
  )
  // (｡-ω-)zzz should the reviewer run on this repository, and may a docs-only push skip it?
  .get(
    '/repository',
    { query: RepositorySettingsQuerySchema },
    async ({ headers, query, status }) => {
      if (!authorized(headers.authorization)) return status(401, 'Unauthorized')
      const repo = await getRepositorySlug(query.repo, query.repositoryId)
      return (await getRepositoryWatch(repo)) ?? status(404, 'Not found')
    },
  )
  // (｀・ω・´) the reviewer as the console set it, keys decrypted — the only place they leave studio
  .get('/reviewer', async ({ headers, set, status }) => {
    if (!authorized(headers.authorization)) return status(401, 'Unauthorized')
    set.headers['cache-control'] = 'no-store'
    return getReviewerSecrets()
  })
