import { onlyTakes, withBodyLimit } from '@code-whiskers/studio-api'
import { auth } from '@code-whiskers/studio-service'
import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/api/auth/$')({
  server: {
    handlers: {
      GET: ({ request }) => {
        return auth.handler(request)
      },
      POST: ({ request }) => {
        return withBodyLimit(request, auth.handler)
      },
      ANY: onlyTakes('GET, POST', 'Signing in takes a GET or a POST.'),
    },
  },
})
