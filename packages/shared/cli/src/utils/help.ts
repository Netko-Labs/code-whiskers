/**
 * ✧･ﾟ: *✧･ﾟ:* HELP UTILITIES *:･ﾟ✧*:･ﾟ✧
 *
 * CLI help output (◕‿◕✿)
 */

export const printHelp = () => {
  console.log(`
Monorepo CLI

Usage: bun run repo <command> [options]

Development
  dev --app <name>           Start full dev environment (docker + db + dev server)
  serve --app <name>         Start the dev server only
  build --app <name>         Build for production

Docker
  docker:up --app <name>     Start Docker containers
  docker:down --app <name>   Stop Docker containers

Database
  db:migrate --app <name>    Run database migrations
  db:generate --app <name>   Generate migrations from schema
  db:push --app <name>       Push schema changes (no migration)
  db:studio --app <name>     Open Drizzle Studio GUI

Generators
  generate:app [name]        Create a new app
  generate:lib [name]        Create a shared library

Testing
  test [--app <name>]        Run tests, or only an app's and those of its packages
  test --watch               Run tests in watch mode
  test --coverage            Run tests with coverage
  smoke [--app <name>]       Start the built apps as a deploy does, check that they answer and stop
  smoke --then "<command>"   ...and run a command against them before they stop

Utilities
  status                     Show monorepo status (docker, ports, apps)
  info --app <name>          Show detailed app information
  logs --app <name>          View Docker container logs
  logs --app <name> -f       Follow logs in real-time
  logs --app <name> --service=<service>
                             View the logs of one service
  clean                      Remove build output and caches
  reset --app <name>         Delete the app's local database and start an empty, migrated one

Project
  rename <new-scope>         Rename project scope (e.g., @my-company)
  rename:preview <scope>     Preview rename changes without modifying

Options
  --app <name>               Specify target app
  --help, -h                 Show this help message

Examples
  bun run repo dev --app studio
  bun run repo db:studio --app studio
  bun run repo test --coverage
  bun run repo logs --app studio -f
  bun run repo reset --app studio
`)
}
