// Run by studio-only.test.ts as a process of its own: once a test file has loaded every route, Bun
// lets no other file stand in for the service behind them.
import { app } from '../../src/app'

app.listen({ port: 0, hostname: '127.0.0.1' })
process.send?.({
  port: app.server?.port,
  routes: app.routes.map(({ method, path }) => ({ method, path })),
})
