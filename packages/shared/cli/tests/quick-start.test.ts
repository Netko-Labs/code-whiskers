import { describe, expect, test } from 'bun:test'
import { existsSync, readFileSync } from 'node:fs'
import * as path from 'node:path'
import { YAML } from 'bun'
import { getAppDir, getAvailableApps } from '../src/utils/apps'
import { loadEnvFile } from '../src/utils/shell'

interface Compose {
  services: Record<
    string,
    { image: string; ports: string[]; environment: Record<string, string>; healthcheck?: object }
  >
}

const apps = getAvailableApps().filter((app) =>
  existsSync(path.join(getAppDir(app), 'compose.yml')),
)
const sampleOf = (app: string) => loadEnvFile(path.join(getAppDir(app), 'sample.env'))

describe.each(apps)('%s runs from its sample env', (app) => {
  const compose = YAML.parse(
    readFileSync(path.join(getAppDir(app), 'compose.yml'), 'utf8'),
  ) as Compose
  const services = Object.values(compose.services)

  test('against the database its compose file creates', () => {
    const [postgres] = services.filter(({ image }) => image.startsWith('postgres'))
    const url = new URL(sampleOf(app).DATABASE_URL ?? '')

    expect(postgres?.environment).toEqual({
      POSTGRES_USER: url.username,
      POSTGRES_PASSWORD: url.password,
      POSTGRES_DB: url.pathname.slice(1),
    })
    expect(postgres?.ports.join()).toContain(`:-${url.port}}:5432`)
  })

  // `docker:up` returns once these pass; without one the first migration races the database
  test('and says when that database is ready', () => {
    expect(services.filter(({ healthcheck }) => !healthcheck)).toEqual([])
  })
})

test('the samples let studio and whiskers talk to each other', () => {
  expect(sampleOf('studio').INTERNAL_TOKEN).toBeTruthy()
  expect(sampleOf('studio').INTERNAL_TOKEN).toBe(sampleOf('whiskers').INTERNAL_TOKEN)
})
