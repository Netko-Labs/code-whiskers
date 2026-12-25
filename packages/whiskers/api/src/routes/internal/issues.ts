import { IssueDeleteBodySchema, IssueLifecycleBodySchema } from '@code-whiskers/whiskers-domain'
import { deleteIssue, setIssueLifecycle } from '@code-whiskers/whiskers-service'
import { Elysia } from 'elysia'
import { authorized } from './authorized'

export const issueMirrorRoutes = new Elysia({ name: 'internal-issues', prefix: '/internal' })
  // (￣ー￣)ゞ a human resolved or archived issues in studio; mirror it so ingest can act on it
  .post('/issues/lifecycle', { body: IssueLifecycleBodySchema }, async ({ request, body, set }) => {
    if (!authorized(request.headers.get('authorization'))) {
      set.status = 401
      return { error: 'unauthorized' }
    }
    return { issues: await setIssueLifecycle(body) }
  })
  // (︶︹︺) a person deleted an issue in studio; its events go too, and one that is gone is fine
  .post('/issues/delete', { body: IssueDeleteBodySchema }, async ({ request, body, set }) => {
    if (!authorized(request.headers.get('authorization'))) {
      set.status = 401
      return { error: 'unauthorized' }
    }
    return { deleted: await deleteIssue(body) }
  })
