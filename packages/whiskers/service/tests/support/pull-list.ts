import { spyOn } from 'bun:test'
import {
  type Finding,
  findingTable,
  type PullRequest,
  type PullRequestList,
  PullRequestListQuerySchema,
  type Review,
  reviewTable,
} from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { getPullRequests } from '../../src/queries'
import * as studio from '../../src/shared/studio/studio-client'

export const at = (minute: number) => new Date(Date.UTC(2026, 9, 1, 12, minute))

/** A row of `acme/shop`; its head is `head-<number>`, and a review is of that commit too. */
export const pull = (number: number, patch: Partial<PullRequest> = {}) => ({
  owner: 'acme',
  repo: 'shop',
  number,
  state: 'open' as const,
  headSha: `head-${number}`,
  updatedAt: at(number),
  ...patch,
})

export async function review(prNumber: number, patch: Partial<Review> = {}): Promise<string> {
  const [row] = await db
    .insert(reviewTable)
    .values({
      owner: 'acme',
      repo: 'shop',
      prNumber,
      headSha: `head-${prNumber}`,
      status: 'completed',
      ...patch,
    })
    .returning({ id: reviewTable.id })
  return row?.id ?? ''
}

export const finding = async (reviewId: string, patch: Partial<Finding> = {}) =>
  await db.insert(findingTable).values({
    reviewId,
    file: 'src/total.ts',
    severity: 'high',
    category: 'bug',
    title: 'Money as floats',
    body: '',
    ...patch,
  })

export const list = (query: Record<string, string> = {}): Promise<PullRequestList> =>
  getPullRequests(PullRequestListQuerySchema.parse(query))

export const numbers = ({ pullRequests }: PullRequestList): number[] =>
  pullRequests.map(({ number }) => number)

/** The console dismissed these findings of the repository, each named `file:title`. */
export const dismissInConsole = (repository: string, ...itemRefs: string[]) =>
  spyOn(studio, 'readFromStudio').mockImplementation((async (path, { scope }) => ({
    value:
      path === 'suppressions' && scope === repository
        ? itemRefs.map((itemRef) => ({
            itemKind: 'finding',
            itemRef,
            status: 'dismissed',
            note: null,
          }))
        : [],
    headers: new Headers(),
    isKnown: true,
  })) as typeof studio.readFromStudio)
