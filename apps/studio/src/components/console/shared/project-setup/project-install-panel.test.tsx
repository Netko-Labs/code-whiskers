import { expect, test } from 'bun:test'
import type { WhiskersProject } from '@/integrations/whiskers'
import { renderPage } from '@/shared/render-page'
import { ProjectInstallPanel } from './project-install-panel'

const at = new Date('2026-12-24T12:00:00Z')
const SILENT = {
  id: '7',
  name: 'web',
  repository: null,
  lastEventAt: null,
  lastLogAt: null,
  lastSpanAt: null,
  issues: 0,
  createdAt: at,
  keys: [],
} as WhiskersProject

const said = (patch: Partial<WhiskersProject> = {}) =>
  renderPage(<ProjectInstallPanel project={{ ...SILENT, ...patch }} />)

test('a project whose logs and traces arrive is not told that it never sent anything', async () => {
  expect(await said()).toContain('has not sent anything yet')
  const traced = await said({ lastSpanAt: at })
  expect(traced).toContain('has not sent an error yet')
  expect(traced).toContain('already sends over OpenTelemetry')
})
