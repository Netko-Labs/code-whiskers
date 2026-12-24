import type { Member, MemberRow } from './types'

/** One member per user, with every installation that lets them in and the freshest sync among them. */
export function membersFromRows(rows: MemberRow[], lastActive: Map<string, Date>): Member[] {
  const byUser = new Map<string, Member>()
  for (const { login, syncedAt, ...person } of rows) {
    const member = byUser.get(person.id) ?? {
      ...person,
      organizations: [],
      lastSyncedAt: syncedAt,
      lastActiveAt: lastActive.get(person.id) ?? null,
    }
    member.organizations.push(login)
    if (syncedAt > member.lastSyncedAt) member.lastSyncedAt = syncedAt
    byUser.set(person.id, member)
  }
  return [...byUser.values()].sort((a, b) => a.name.localeCompare(b.name))
}
