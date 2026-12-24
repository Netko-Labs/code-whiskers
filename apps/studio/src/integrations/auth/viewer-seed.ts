import { createIsomorphicFn } from '@tanstack/react-start'
import type { ViewerSeed } from './types'

/** The server knows the cookie, so a document arrives already decided; in the browser a query asks. */
export const readViewerSeed = createIsomorphicFn()
  .server(async (): Promise<ViewerSeed> => (await import('@/server/viewer')).readViewer())
  .client(async (): Promise<ViewerSeed> => ({ status: 'unknown' }))
