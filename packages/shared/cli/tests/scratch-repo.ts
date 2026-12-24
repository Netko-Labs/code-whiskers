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

/**
 * A monorepo in a temporary folder with this CLI, one app called `demo`, and a `docker` that only
 * writes down how it was called. The CLI finds its repository from its own path, so the copy works
 * on the copy.
 */
export class ScratchRepo {
  private readonly root = realpathSync(mkdtempSync(path.join(tmpdir(), 'repo-cli-')))
  private readonly callLog = path.join(this.root, 'calls.log')

  constructor() {
    this.write('package.json', '{"workspaces":["apps/*","packages/shared/*","packages/demo/*"]}')
    this.write('apps/demo/package.json', '{"name":"demo-app"}')
    this.write('apps/demo/compose.yml', 'services: {}')
    this.write('apps/demo/.env', 'DATABASE_URL=postgres://demo')
    this.write(
      'packages/demo/repository/package.json',
      JSON.stringify({ scripts: { 'db:migrate': 'echo "migrate $DATABASE_URL" >> "$CALLS"' } }),
    )
    this.fake('docker', 'echo "docker $* in $(basename "$PWD")" >> "$CALLS"')
    cpSync(path.join(import.meta.dir, '../src'), path.join(this.root, 'packages/shared/cli/src'), {
      recursive: true,
    })
  }

  write(file: string, content = ''): void {
    const target = path.join(this.root, file)
    mkdirSync(path.dirname(target), { recursive: true })
    writeFileSync(target, content)
  }

  /** Stands in for a program the CLI calls. */
  fake(program: string, script: string): void {
    this.write(`bin/${program}`, `#!/bin/sh\n${script}\n`)
    chmodSync(path.join(this.root, 'bin', program), 0o755)
  }

  has(file: string): boolean {
    return existsSync(path.join(this.root, file))
  }

  run(...args: string[]): { exitCode: number; stdout: string } {
    const entry = path.join(this.root, 'packages/shared/cli/src/index.ts')
    const { exitCode, stdout } = Bun.spawnSync([process.execPath, entry, ...args], {
      cwd: this.root,
      env: {
        ...process.env,
        PATH: `${this.root}/bin:${process.env.PATH}`,
        CALLS: this.callLog,
      },
    })
    return { exitCode, stdout: stdout.toString() }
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
