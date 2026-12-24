import { Elysia } from 'elysia'
import { alertRoutes } from './alerts'
import { githubRoutes } from './github'
import { issueMirrorRoutes } from './issues'
import { loopRoutes } from './loop'
import { reviewerRoutes } from './reviewer'
import { reviewDecisionRoutes } from './reviews'

export const internalRoutes = new Elysia({ name: 'internal' })
  .use(loopRoutes)
  .use(githubRoutes)
  .use(issueMirrorRoutes)
  .use(alertRoutes)
  .use(reviewerRoutes)
  .use(reviewDecisionRoutes)
