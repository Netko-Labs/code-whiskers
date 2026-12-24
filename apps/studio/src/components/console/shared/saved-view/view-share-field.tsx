import { NativeSelect, NativeSelectOption } from '@code-whiskers/ui/components/native-select'
import { Switch } from '@code-whiskers/ui/components/switch'
import { defaultTeamOf, type ViewShareFieldProps } from './lib'

export function ViewShareField({ draft, teams, preferredTeam, onChange }: ViewShareFieldProps) {
  const chosen = teams.find((team) => team.installationId === draft.installationId)
  const team = chosen ?? defaultTeamOf(teams, preferredTeam)

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-6">
        <label htmlFor="view-shared" className="flex min-w-0 flex-col gap-0.5 text-ui">
          <span className="font-medium text-foreground">Share with {team?.login}</span>
          <span className="text-2xs text-muted-foreground">
            Everyone in it can open the query. Only you can change or delete it.
          </span>
        </label>
        <Switch
          id="view-shared"
          checked={draft.isShared}
          onCheckedChange={(isShared) =>
            onChange({ isShared, installationId: isShared ? (team?.installationId ?? null) : null })
          }
          className="mt-0.5"
        />
      </div>
      {draft.isShared && teams.length > 1 && (
        <NativeSelect
          aria-label="Organization"
          value={team?.installationId}
          onChange={(event) => onChange({ installationId: Number(event.target.value) })}
        >
          {teams.map(({ installationId, login }) => (
            <NativeSelectOption key={installationId} value={installationId}>
              {login}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      )}
    </div>
  )
}
