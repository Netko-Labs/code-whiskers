import { expect, test } from 'bun:test'
import type { QueryClient } from '@tanstack/react-query'
import { triageActivityQuery } from '@/integrations/studio-api'
import { whiskersSuspectCommitsQuery } from '@/integrations/whiskers'
import { failRead } from '@/shared/fail-read'
import { renderPage } from '@/shared/render-page'
import { issueTriageRef } from '../../shared/console-data'
import { detailWith, issueWith } from '../lib/utils/test-fixtures'
import { IssueRail } from './issue-rail'

const issue = issueWith()

const rail = (seed: (queryClient: QueryClient) => unknown) =>
  renderPage(<IssueRail issue={issue} detail={detailWith()} isFailed={false} />, { seed })

const seedCommits = (queryClient: QueryClient) =>
  queryClient.setQueryData(whiskersSuspectCommitsQuery(issue.id).queryKey, {
    version: null,
    repository: null,
    commitStatus: null,
    commits: [],
  })

test('no part of the rail comes in before the one above it has said how tall it is', async () => {
  const html = await rail(seedCommits)
  expect(html).not.toContain('Suspect commits')
  expect(html).not.toContain('Activity')
})

test('they come in together, also when one of them could not be read', async () => {
  const html = await rail((queryClient) => {
    seedCommits(queryClient)
    failRead(queryClient, triageActivityQuery(issueTriageRef(issue)).queryKey)
  })
  expect(html).toContain('Suspect commits')
  expect(html).toContain('The activity did not load.')
})
