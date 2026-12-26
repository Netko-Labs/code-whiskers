import { app, withBodyLimit } from '@code-whiskers/studio-api'
import { createFileRoute } from '@tanstack/react-router'

function handler({ request }: { request: Request }) {
  return withBodyLimit(request, (readable) => app.handle(readable))
}

export const Route = createFileRoute('/api/$')({
  server: {
    handlers: {
      ANY: handler,
    },
  },
})
