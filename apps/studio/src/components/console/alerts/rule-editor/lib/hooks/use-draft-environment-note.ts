import { useEnvironmentNote } from '../../../shared/rule-environment'
import type { RuleEditorModel } from '../types'
import { shapeOfDraft } from '../utils'

/** What is known of the environment typed so far, as long as the draft says where to look. */
export function useDraftEnvironmentNote({
  draft,
  installations,
}: Pick<RuleEditorModel, 'draft' | 'installations'>): string | null {
  const noteOf = useEnvironmentNote()
  const owner = installations.find(({ installationId }) => installationId === draft.installationId)
  if (!owner || (!draft.isAnyProject && draft.projectIds.length === 0)) return null
  return noteOf({ ...shapeOfDraft(draft), organization: owner.login })
}
