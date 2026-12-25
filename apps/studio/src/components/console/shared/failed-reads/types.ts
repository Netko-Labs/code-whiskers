import type { QueryState, UseQueryResult } from '@tanstack/react-query'

export type ReadProgress = Pick<UseQueryResult, 'isPending' | 'errorUpdateCount'>

export type ReadAnswer = Pick<UseQueryResult, 'errorUpdatedAt' | 'dataUpdatedAt'>

export type ReadFailure = ReadAnswer & Pick<UseQueryResult, 'error'>

export type ReadState = Pick<QueryState, 'data'>
