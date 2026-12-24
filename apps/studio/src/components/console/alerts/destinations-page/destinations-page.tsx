import { Button } from '@code-whiskers/ui/components/button'
import { DataList, DataListFooter, DataListSkeleton } from '@/components/shared/data-list'
import { EmptyState, ErrorState } from '@/components/shared/empty-state'
import { Page } from '@/components/shared/page'
import { NewLabel, TopbarActions } from '../../console-topbar'
import { ConnectGithub } from '../../shared/connect-github'
import { AlertsToolbar } from '../shared/alerts-toolbar'
import { useDestinationActions } from '../shared/destination-actions'
import { DestinationDialog, useDestinationDialog } from '../shared/destination-dialog'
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
  const dialog = useDestinationDialog()

  if (model.isError) return <ErrorState title="Destinations did not load" onRetry={model.retry} />
  if (!model.isLoading && model.installations.length === 0) {
    return <ConnectGithub subject="Destinations" />
  }

  const destinations = model.entries.map((entry) => entry.destination)

  return (
    <>
      {!model.isLoading && destinations.length === 0 ? (
        <EmptyState
          title="Alerts have nowhere to go"
          description="A destination is a Slack or Discord channel, or any HTTPS address. Rules that wait for one arm themselves."
          action={
            <Button size="sm" onClick={dialog.add}>
              Add a destination
            </Button>
          }
        />
      ) : (
        <>
          <TopbarActions>
            <Button
              ref={dialog.addButton}
              size="sm"
              disabled={model.isLoading}
              onClick={dialog.add}
            >
              <NewLabel thing="destination" />
            </Button>
          </TopbarActions>
          {model.isLoading ? (
            <DataListSkeleton rows={3} density="auto" />
          ) : (
            <>
              <DataList label="Destinations">
                {model.entries.map((entry) => (
                  <DestinationRow
                    key={entry.destination.id}
                    entry={entry}
                    aftermath={aftermathOf(entry, destinations)}
                    isTesting={actions.testingId === entry.destination.id}
                    isOwnerShown={model.installations.length > 1}
                    onTest={() => actions.test(entry.destination)}
                    onEdit={() => dialog.edit(entry.destination)}
                    onDelete={() => actions.remove(entry.destination)}
                  />
                ))}
              </DataList>
              <DataListFooter>
                Webhook URLs are stored encrypted and never shown again.
              </DataListFooter>
            </>
          )}
        </>
      )}
      <DestinationDialog
        dialog={dialog}
        installations={model.installations}
        onSaved={(saved) => {
          dialog.close()
          if (saved.isUnproven) actions.test(saved)
        }}
      />
    </>
  )
}
