import {
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import * as path from 'node:path'
import { getRootDir } from '../src/utils/shell'

/**
 * A monorepo in a temporary folder with this CLI, one app called `demo`, and a `docker` that only
 * writes down how it was called. The CLI finds its repository from its own path, so the copy works
 * on the copy.
 */
export class ScratchRepo {
  private readonly root = realpathSync(mkdtempSync(path.join(tmpdir(), 'repo-cli-')))
  private readonly callLog = path.join(this.root, 'calls.log')

  /** `env` is what the shell that calls the CLI has set. */
  constructor(private readonly env: Record<string, string> = {}) {
    this.write('package.json', '{"workspaces":["apps/*","packages/shared/*","packages/demo/*"]}')
    this.write('apps/demo/package.json', '{"name":"demo-app"}')
    this.write('apps/demo/compose.yml', 'services: {}')
    this.write('apps/demo/.env', 'DATABASE_URL=postgres://demo')
    this.write(
      'packages/demo/repository/package.json',
      JSON.stringify({ scripts: { 'db:migrate': 'echo "migrate $DATABASE_URL" >> "$CALLS"' } }),
    )
    this.fake('docker', 'echo "docker $* in $(basename "$PWD")" >> "$CALLS"')
    this.copy('packages/shared/cli/src')
  }

  path(file: string): string {
    return path.join(this.root, file)
  }

  /** Brings a file or folder over from the real repository. */
  copy(file: string): void {
    cpSync(path.join(getRootDir(), file), this.path(file), { recursive: true })
  }

  write(file: string, content = ''): void {
    const target = this.path(file)
    mkdirSync(path.dirname(target), { recursive: true })
    writeFileSync(target, content)
  }

  /** Stands in for a program the CLI calls. */
  fake(program: string, script: string): void {
    this.write(`bin/${program}`, `#!/bin/sh\n${script}\n`)
    chmodSync(this.path(`bin/${program}`), 0o755)
  }

  has(file: string): boolean {
    return existsSync(this.path(file))
  }

  run(...args: string[]): { exitCode: number; stdout: string } {
    const { exitCode, stdout } = Bun.spawnSync(this.command(args), this.surroundings())
    return { exitCode, stdout: stdout.toString() }
  }

  start(...args: string[]) {
    return Bun.spawn(this.command(args), { ...this.surroundings(), stderr: 'pipe' })
  }

  /** Like `run`, while this process goes on: for a CLI that talks to a server the test holds. */
  async runBeside(...args: string[]): Promise<{ exitCode: number; output: string }> {
    const cli = this.start(...args)
    const [stdout, stderr] = await Promise.all([cli.stdout.text(), cli.stderr.text()])
    return { exitCode: await cli.exited, output: stdout + stderr }
  }

  private command(args: string[]): string[] {
    return [process.execPath, this.path('packages/shared/cli/src/index.ts'), ...args]
  }

  private surroundings() {
    const { DATABASE_URL: _ownDatabase, ...inherited } = process.env
    const env = {
      ...inherited,
      ...this.env,
      PATH: `${this.root}/bin:${process.env.PATH}`,
      CALLS: this.callLog,
    }
    return { cwd: this.root, env }
  }

  /** What the CLI set in motion, in order. */
  calls(): string[] {
    if (!existsSync(this.callLog)) return []
    return readFileSync(this.callLog, 'utf8').trim().split('\n')
  }

  remove(): void {
    rmSync(this.root, { recursive: true, force: true })
  }
}
