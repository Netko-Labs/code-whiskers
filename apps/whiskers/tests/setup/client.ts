import { expect } from 'bun:test'
import { app } from '@code-whiskers/whiskers-api'
import { INTERNAL_TOKEN } from './constants'
import type { IssuePage, Project } from './types'

export const call = (
  method: string,
  path: string,
  body?: RequestInit['body'],
  headers: Record<string, string> = {},
  signal?: AbortSignal,
) => app.handle(new Request(`http://whiskers.test${path}`, { method, headers, body, signal }))

/** `/v1` as studio reaches it. */
export async function v1<T>(method: string, path: string, body?: unknown): Promise<T> {
  const answer = await call(method, `/v1${path}`, body ? JSON.stringify(body) : undefined, {
    authorization: `Bearer ${INTERNAL_TOKEN}`,
    'content-type': 'application/json',
  })
  expect(answer.status).toBe(200)
  return (await answer.json()) as T
}

export const newProject = (name: string) => v1<Project>('POST', '/projects', { name })
export const issuesOf = (project: Project) =>
  v1<IssuePage>('GET', `/issues?projectId=${project.id}`)

export const thrown = (value: string, patch: Record<string, unknown> = {}) => ({
  event_id: crypto.randomUUID().replaceAll('-', ''),
  exception: {
    values: [
      {
        type: 'TypeError',
        value,
        stacktrace: { frames: [{ filename: 'src/cart.ts', function: 'total', lineno: 12 }] },
      },
    ],
  },
  ...patch,
})

/** As the SDKs send it: a header line, then an item header and its payload. */
export const envelope = (event: Record<string, unknown>, type = 'event') =>
  [{ event_id: event.event_id }, { type }, event].map((x) => JSON.stringify(x)).join('\n')

export const sendEnvelope = (
  project: Project,
  body: RequestInit['body'],
  key = project.keys[0].publicKey,
) =>
  call('POST', `/api/${project.id}/envelope/`, body, {
    'x-sentry-auth': `Sentry sentry_version=7, sentry_key=${key}, sentry_client=test/1`,
  })

export const send = (project: Project, event: Record<string, unknown>, key?: string) =>
  sendEnvelope(project, envelope(event), key)
