import { readFileSync } from 'node:fs'
import * as path from 'node:path'
import { YAML } from 'bun'
import { loadEnvFile } from '../src/utils/shell'

interface Compose {
  services: Record<
    string,
    { image: string; ports: string[]; environment: Record<string, string>; healthcheck?: object }
  >
}

/** The database an app's compose file creates, next to the one its sample env asks for. */
export function localDatabase(appDir: string) {
  const compose = YAML.parse(readFileSync(path.join(appDir, 'compose.yml'), 'utf8')) as Compose
  const services = Object.values(compose.services)
  const postgres = services.find(({ image }) => image.startsWith('postgres'))
  const url = new URL(loadEnvFile(path.join(appDir, 'sample.env')).DATABASE_URL ?? '')
  return {
    created: {
      ...postgres?.environment,
      port: postgres?.ports.join().match(/:-(\d+)\}:5432/)?.[1],
    },
    wanted: {
      POSTGRES_USER: url.username,
      POSTGRES_PASSWORD: url.password,
      POSTGRES_DB: url.pathname.slice(1),
      port: url.port,
    },
    withoutHealthcheck: services.filter(({ healthcheck }) => !healthcheck),
  }
}
