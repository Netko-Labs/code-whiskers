import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { createSavedQuery, savedQueriesQuery, updateSavedQuery } from '@/integrations/studio-api'
import { failureReason } from '@/shared/failure-reason'
import { useConsoleStore } from '../../../../use-console-store'
import type { SavedViewState, SaveViewProps, ViewDraft } from '../types'
import { describeView, isSameView, paramsOf, scopeOwnerOf, viewParamsOf } from '../utils'
import { useProjectName } from './use-project-name'

const say = (message: string) => useConsoleStore.getState().flash(message)

/** `?saved=` names the view a page was opened from; it stays while the filters change. */
export function useSavedView({ section, params, read }: SaveViewProps): SavedViewState {
  const { scope, saved: openedId } = useSearch({ strict: false })
  const { data } = useQuery({ ...savedQueriesQuery(), retry: false, enabled: !!openedId })
  const projectName = useProjectName()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const refresh = () => queryClient.invalidateQueries({ queryKey: savedQueriesQuery().queryKey })

  const current = viewParamsOf(params, scope)
  const saved = data?.find((view) => view.id === openedId && view.section === section)
  const updating = useMutation({
    mutationFn: (id: string) => updateSavedQuery(id, { params: current }),
    onSuccess: async () => {
      await refresh()
      say(`${saved?.name ?? 'The view'} updated`)
    },
    onError: (error) => say(`Not updated: ${failureReason(error)}`),
  })

  return {
    opened: saved ? { saved, isChanged: !isSameView(paramsOf(saved), current, read) } : null,
    words: describeView(section, current, projectName),
    scopeOwner: scopeOwnerOf(scope),
    isUpdating: updating.isPending,
    update: () => saved && updating.mutate(saved.id),
    create: async (draft: ViewDraft) => {
      try {
        const { id } = await createSavedQuery({ ...draft, section, params: current })
        await refresh()
        say(`${draft.name} saved`)
        void navigate({
          to: '.',
          search: (previous) => ({ ...previous, saved: id }),
          replace: true,
          resetScroll: false,
        })
        return true
      } catch (error) {
        say(`Not saved: ${failureReason(error)}`)
        return false
      }
    },
  }
}
