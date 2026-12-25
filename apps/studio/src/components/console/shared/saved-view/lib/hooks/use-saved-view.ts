import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { createSavedQuery, savedQueriesQuery, updateSavedQuery } from '@/integrations/studio-api'
import { failureReason } from '@/shared/failure-reason'
import { useStillHere } from '@/shared/still-here'
import { ownerInView, useConsoleScope } from '../../../console-scope'
import { flash, flashFailure } from '../../../flash'
import type { SavedViewState, SaveViewProps, ViewDraft } from '../types'
import { describeView, isSameView, paramsOf, viewParamsOf } from '../utils'
import { useProjectName } from './use-project-name'

/** `?saved=` names the view a page was opened from; it stays while the filters change. */
export function useSavedView({ section, params, read }: SaveViewProps): SavedViewState {
  const place = useSearch({ strict: false })
  const scope = useConsoleScope()
  const openedId = place.saved
  const { data } = useQuery({ ...savedQueriesQuery(), retry: false, enabled: !!openedId })
  const projectName = useProjectName()
  const navigate = useNavigate()
  const isStillHere = useStillHere()
  const queryClient = useQueryClient()
  const refresh = () => queryClient.invalidateQueries({ queryKey: savedQueriesQuery().queryKey })

  const current = viewParamsOf(params, place)
  const saved = data?.find((view) => view.id === openedId && view.section === section)
  const updating = useMutation({
    mutationFn: (id: string) => updateSavedQuery(id, { params: current }),
    onSuccess: async () => {
      await refresh()
      flash(`${saved?.name ?? 'The query'} updated`)
    },
    onError: (error) => flashFailure(`Not updated: ${failureReason(error)}`),
  })

  return {
    opened: saved ? { saved, isChanged: !isSameView(paramsOf(saved), current, read) } : null,
    words: describeView(section, current, projectName),
    scopeOwner: ownerInView(scope),
    isUpdating: updating.isPending,
    update: () => saved && updating.mutate(saved.id),
    create: async (draft: ViewDraft) => {
      const { id } = await createSavedQuery({ ...draft, section, params: current })
      await refresh()
      flash(`${draft.name} saved`)
      if (!isStillHere()) return
      await navigate({
        to: '.',
        search: (previous) => ({ ...previous, saved: id }),
        replace: true,
        resetScroll: false,
      })
    },
  }
}
