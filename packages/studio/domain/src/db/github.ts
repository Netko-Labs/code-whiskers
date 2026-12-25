import { relations } from 'drizzle-orm'
import { bigint, boolean, index, pgTable, primaryKey, text, timestamp } from 'drizzle-orm/pg-core'
import { DEFAULT_DOCS_PATHS } from '../values'
import { user } from './auth'

/**
 * An account CodeWhiskers is installed on — a GitHub org or a personal account.
 * Keyed by the installation, because that is what grants access to the repos;
 * an org we can see but are not installed on has nothing to show.
 */
export const organization = pgTable('organization', {
  installationId: bigint('installation_id', { mode: 'number' }).primaryKey(),
  // GitHub's id for the account: what a reinstall is recognized by. Null until the next sync.
  accountId: bigint('account_id', { mode: 'number' }),
  login: text('login').notNull(),
  name: text('name'),
  avatarUrl: text('avatar_url'),
  accountType: text('account_type', { enum: ['User', 'Organization'] }).notNull(),
  syncedAt: timestamp('synced_at').defaultNow().notNull(),
  // When GitHub said the App was removed there; null again once it lists the installation.
  uninstalledAt: timestamp('uninstalled_at'),
})

/** Which signed-in users can see which installation. */
export const organizationMember = pgTable(
  'organization_member',
  {
    installationId: bigint('installation_id', { mode: 'number' })
      .notNull()
      .references(() => organization.installationId, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    syncedAt: timestamp('synced_at').defaultNow().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.installationId, t.userId] }),
    index('organization_member_user').on(t.userId),
  ],
)

export const repository = pgTable(
  'repository',
  {
    id: bigint('id', { mode: 'number' }).primaryKey(),
    installationId: bigint('installation_id', { mode: 'number' })
      .notNull()
      .references(() => organization.installationId, { onDelete: 'cascade' }),
    owner: text('owner').notNull(),
    name: text('name').notNull(),
    isPrivate: boolean('is_private').default(false).notNull(),
    // Whiskers only reviews a watched repository; the sync never flips this.
    isWatched: boolean('is_watched').default(true).notNull(),
    // A coding agent may merge once whiskers says mergeable and CI is green; a person otherwise.
    isAgentMergeAllowed: boolean('is_agent_merge_allowed').default(false).notNull(),
    // A push that touched only these paths since the last review passes on that review's verdict.
    isDocsOnlySkipped: boolean('is_docs_only_skipped').default(true).notNull(),
    docsPaths: text('docs_paths')
      .array()
      .default([...DEFAULT_DOCS_PATHS])
      .notNull(),
    language: text('language'),
    defaultBranch: text('default_branch'),
    pushedAt: timestamp('pushed_at'),
    syncedAt: timestamp('synced_at').defaultNow().notNull(),
  },
  (t) => [index('repository_installation').on(t.installationId)],
)

/**
 * An installation of the App nobody approved here. Kept out of `organization` on purpose: every read
 * of that table may take its rows for approved.
 */
export const installationRequest = pgTable('installation_request', {
  installationId: bigint('installation_id', { mode: 'number' }).primaryKey(),
  accountId: bigint('account_id', { mode: 'number' }),
  login: text('login').notNull(),
  avatarUrl: text('avatar_url'),
  accountType: text('account_type', { enum: ['User', 'Organization'] }).notNull(),
  // The GitHub login of whoever installed it; null when no webhook said.
  installedBy: text('installed_by'),
  isIgnored: boolean('is_ignored').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
})

export const organizationRelations = relations(organization, ({ many }) => ({
  members: many(organizationMember),
  repositories: many(repository),
}))

export const repositoryRelations = relations(repository, ({ one }) => ({
  organization: one(organization, {
    fields: [repository.installationId],
    references: [organization.installationId],
  }),
}))
