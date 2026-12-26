# @code-whiskers/cli

Monorepo CLI for managing apps, databases, Docker, and development workflows.

## Installation

The CLI is automatically available when you install the monorepo dependencies.

## Usage

```bash
bun run repo <command> [options]
```

Or use the convenience scripts in the root package.json:

```bash
bun run dev          # Studio's full dev environment
bun run test         # Every package's tests
bun run status       # Monorepo status
bun run clean        # Remove build output and caches
bun run gen:app      # Create an app
bun run gen:lib      # Create a shared library
```

## Commands

### Development

| Command | Description |
|---------|-------------|
| `dev --app <name>` | Start full dev environment (docker + db + dev server) |
| `serve --app <name>` | Start the dev server only |
| `build --app <name>` | Build for production |

### Docker

| Command | Description |
|---------|-------------|
| `docker:up --app <name>` | Start Docker containers and wait until they are healthy |
| `docker:down --app <name>` | Stop Docker containers |

### Database

| Command | Description |
|---------|-------------|
| `db:migrate --app <name>` | Run database migrations |
| `db:generate --app <name>` | Generate migrations from schema |
| `db:push --app <name>` | Push schema changes (no migration) |
| `db:studio --app <name>` | Open Drizzle Studio GUI |

### Generators

| Command | Description |
|---------|-------------|
| `generate:app [name]` | Create a new app; asks for the name unless it is given |
| `generate:lib [name]` | Create a shared library; asks for the name unless it is given |

### Testing

| Command | Description |
|---------|-------------|
| `test [--app <name>]` | Run tests, or only an app's and those of its packages |
| `test --watch` | Run tests in watch mode |
| `test --coverage` | Run tests with coverage |
| `smoke [--app <name>]` | Start the built apps as a deploy does and check that they answer, and leave when told to |
| `smoke --then "<command>"` | The same, then run a command against them before they stop |

`smoke` is what CI runs after the builds. It copies only what each `railpack.json` ships into an
empty folder, runs its start command with made-up settings, and gives each app an empty database on
the server `DATABASE_URL` names (`postgresql://postgres:postgres@localhost:5432/postgres` unless
set), which it drops again. What the apps send over HTTPS stays on this machine: they reach one
host, made for the run with `openssl`, and it keeps what it is told.

The command after `--then` finds each app in `<APP>_URL` and its database in `<APP>_DATABASE_URL`,
their secrets in `AUTH_SECRET` and `INTERNAL_TOKEN`, that host in `OUTSIDE_URL` and a list of what it
was told in `OUTBOX_URL`. CI gives it `bun run test:alert-path`, which follows an error from a Sentry
SDK to the alert about it and names the part that breaks, and `bun run test:sentry-sdk`.

### Utilities

| Command | Description |
|---------|-------------|
| `status` | Show monorepo status (docker, ports, apps) |
| `info --app <name>` | Show detailed app information |
| `logs --app <name>` | View Docker container logs |
| `logs --app <name> -f` | Follow logs in real-time |
| `clean` | Remove build output and caches |
| `reset --app <name>` | Delete the app's local database and start an empty, migrated one |

### Project

| Command | Description |
|---------|-------------|
| `rename <new-scope>` | Rename project scope (e.g., @my-company) |
| `rename:preview <scope>` | Preview rename changes |

## Examples

```bash
# Start development for studio app
bun run repo dev --app studio

# Open database GUI
bun run repo db:studio --app studio

# Run tests with coverage
bun run repo test --coverage

# Follow Docker logs
bun run repo logs --app studio -f

# Reset app to fresh state
bun run repo reset --app studio

# Create a new app
bun run repo generate:app my-app
```

## Options

| Option | Description |
|--------|-------------|
| `--app <name>` | Specify target app |
| `--help, -h` | Show help message |
