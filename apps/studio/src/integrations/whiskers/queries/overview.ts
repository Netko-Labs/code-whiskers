import { keepPreviousData, queryOptions } from '@tanstack/react-query'
import { fetchWhiskers } from '../client'
import {
  NO_PROJECT,
  type OverviewParams,
  params,
  scopeKey,
  WHISKERS_QUERY_KEY,
  whiskersOverviewSchema,
} from '../lib'

/** An empty project scope still reads the repository's reviews, so it asks for no project by name. */
export const whiskersOverviewQuery = ({ range, offset, projectIds, repository }: OverviewParams) =>
  queryOptions({
    queryKey: [
      WHISKERS_QUERY_KEY,
      'overview',
      range,
      offset,
      scopeKey(projectIds),
      repository ?? null,
    ],
    queryFn: () =>
      fetchWhiskers(
        `/overview${params({
          range,
          offset: String(offset),
          projectId: projectIds && (projectIds.join(',') || NO_PROJECT),
          repository: repository ?? undefined,
        })}`,
        whiskersOverviewSchema,
      ),
    placeholderData: keepPreviousData,
  })
