import { forwardToWhiskers, postOnly } from '@code-whiskers/studio-api'
import { createFileRoute } from '@tanstack/react-router'

function handler({ request }: { request: Request }) {
  return forwardToWhiskers(request)
}

export const Route = createFileRoute('/webhooks/$')({
  server: {
    handlers: {
      POST: handler,
      ANY: postOnly('GitHub delivers its webhooks to /webhooks/github.'),
    },
  },
})
