import { expect, test } from 'bun:test'
import { proseOf, renderPage } from '@/shared/render-page'
import { APPROVE_CONSEQUENCE } from './github/lib'
import { SettingsMembers } from './members'

/** Who has to approve an account reads here what its people will see. */
test('no page promises a member more than there is for everybody', async () => {
  const members = proseOf(await renderPage(<SettingsMembers />))
  for (const words of [members, APPROVE_CONSEQUENCE]) {
    expect(words).toContain('all errors, logs, traces and reviews on this instance')
    expect(words).not.toContain('everything')
  }
  expect(members).toContain('alert rules and notes of an account are for the members who come')
})
