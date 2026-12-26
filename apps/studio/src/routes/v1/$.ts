import { forwardSignedInToWhiskers, onlyTakes } from '@code-whiskers/studio-api'
import { createFileRoute } from '@tanstack/react-router'

function handler({ request }: { request: Request }) {
  return forwardSignedInToWhiskers(request)
}

export const Route = createFileRoute('/v1/$')({
  server: {
    handlers: {
      GET: handler,
      POST: handler,
      PATCH: handler,
      DELETE: handler,
      ANY: onlyTakes('GET, POST, PATCH, DELETE', 'Nothing under /v1 takes this method.'),
    },
  },
})
