import { Button } from '@code-whiskers/ui/components/button'
import { useRef } from 'react'
import { LoadNote } from '@/components/shared/empty-state'
import { WayOn } from '@/components/shared/text-link'
import { alertRing } from '../../shared/ring-state'
import { SettingsRow, SettingsRowRing, SettingsRows } from '../../shared/settings-ui'
import { useDestinationActions } from '../shared/destination-actions'
import { DestinationDialog, useDestinationDialog } from '../shared/destination-dialog'
import { DestinationEntry } from '../shared/destination-entry'
import { RuleOutcome } from '../shared/rule-outcome'
import { RuleSentence } from '../shared/rule-sentence'
import type { AlertListProps } from './lib'

/** Each rule as the sentence it is, then everyone they tell. */
export function AlertList({ model }: AlertListProps) {
  const { rules, destinations, unheard, isOwnerShown, retry } = model
  const { test, testingId } = useDestinationActions()
  const dialog = useDestinationDialog()
  const list = useRef<HTMLUListElement>(null)

  return (
    <>
      <SettingsRows ref={list} label="Alerts of this project">
        {rules.map(({ rule, sentence, environmentNote }) => (
          <SettingsRow key={rule.id}>
            <SettingsRowRing ring={alertRing(rule)} />
            <span className="flex min-w-0 flex-1 flex-col text-ui">
              <RuleSentence parts={sentence} isQuiet={rule.state === 'muted'} />
              {isOwnerShown && (
                <span className="text-2xs text-muted-foreground">{rule.organization}</span>
              )}
              {rule.state === 'muted' ? (
                <span className="text-2xs text-muted-foreground">Muted</span>
              ) : (
                <>
                  {environmentNote && (
                    <span className="wrap-anywhere text-pretty text-2xs text-severity-warning-ink">
                      {environmentNote}
                    </span>
                  )}
                  {rule.lastFiredAt && <RuleOutcome rule={rule} />}
                </>
              )}
            </span>
            <WayOn
              to="/console/alerts/$ruleId"
              params={{ ruleId: rule.id }}
              aria-label={`Edit ${rule.name}${isOwnerShown ? ` of ${rule.organization}` : ''}`}
              className="shrink-0"
            >
              Edit
            </WayOn>
          </SettingsRow>
        ))}
        {destinations?.map((destination) => (
          <SettingsRow key={destination.id}>
            <DestinationEntry
              destination={destination}
              isOwnerShown={isOwnerShown}
              isTesting={testingId === destination.id}
              onTest={() => test(destination)}
            />
          </SettingsRow>
        ))}
        {unheard.length > 0 && (
          <SettingsRow className="flex-wrap justify-between">
            <span className="text-muted-foreground text-ui">
              A rule with nobody to tell arms itself with the first destination.
            </span>
            <Button size="sm" variant="outline" onClick={dialog.add}>
              Add a destination
            </Button>
          </SettingsRow>
        )}
      </SettingsRows>
      {!destinations && <LoadNote onRetry={retry}>The destinations did not load.</LoadNote>}
      <DestinationDialog
        dialog={dialog}
        installations={unheard}
        returnTo={unheard.length === 0 ? list : undefined}
        onSaved={(saved) => {
          dialog.close()
          test(saved)
        }}
      />
    </>
  )
}
