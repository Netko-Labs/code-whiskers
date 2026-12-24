import { Button } from '@code-whiskers/ui/components/button'
import { IconPlus } from '@tabler/icons-react'
import { useState } from 'react'
import { DataList } from '@/components/shared/data-list'
import { EmptyState, ErrorState } from '@/components/shared/empty-state'
import { Page } from '@/components/shared/page'
import { TopbarActions } from '../../console-topbar'
import { AlertListSkeleton } from '../shared/alert-list-skeleton'
import { AlertsToolbar } from '../shared/alerts-toolbar'
import { ConnectGithub } from '../shared/connect-github'
import { useDestinationActions } from '../shared/destination-actions'
import { DestinationDialog, DIALOG_CLOSED, NEW_DESTINATION } from '../shared/destination-dialog'
import { DestinationRow } from './destination-row'
import { aftermathOf, useDestinations } from './lib'

export function DestinationsPage() {
  return (
    <Page>
      <AlertsToolbar tab="destinations" />
      <DestinationList />
    </Page>
  )
}

/** Every place an alert can go, whether it works, and what depends on it. */
function DestinationList() {
  const model = useDestinations()
  const actions = useDestinationActions()
  const [dialog, setDialog] = useState(DIALOG_CLOSED)

  if (model.isLoading) return <AlertListSkeleton rows={3} />
  if (model.isError) return <ErrorState onRetry={model.retry} />
  if (model.installations.length === 0) return <ConnectGithub subject="Destinations" />

  const destinations = model.entries.map((entry) => entry.destination)
  const addButton = (
    <Button size="sm" onClick={() => setDialog(NEW_DESTINATION)}>
      <IconPlus stroke={1.75} />
      Add destination
    </Button>
  )

  return (
    <>
      {destinations.length === 0 ? (
        <EmptyState
          title="Alerts have nowhere to go"
          description="A destination is a Slack or Discord channel, or any HTTPS address. Rules that wait for one arm themselves."
          action={addButton}
        />
      ) : (
        <>
          <TopbarActions>{addButton}</TopbarActions>
          <DataList label="Destinations" isDivided>
            {model.entries.map((entry) => (
              <DestinationRow
                key={entry.destination.id}
                entry={entry}
                aftermath={aftermathOf(entry, destinations)}
                isTesting={actions.testingId === entry.destination.id}
                isOwnerShown={model.installations.length > 1}
                onTest={() => actions.test(entry.destination)}
                onEdit={() => setDialog({ isOpen: true, destination: entry.destination })}
                onRemove={() => actions.remove(entry.destination)}
              />
            ))}
          </DataList>
          <p className="m-0 px-gutter py-4 text-2xs text-faint">
            Webhook URLs are stored encrypted and never shown again.
          </p>
        </>
      )}
      <DestinationDialog
        state={dialog}
        installations={model.installations}
        onOpenChange={(isOpen) => setDialog((current) => ({ ...current, isOpen }))}
        onSaved={(saved) => {
          setDialog((current) => ({ ...current, isOpen: false }))
          if (saved.isUnproven) actions.test(saved)
        }}
      />
    </>
  )
}
