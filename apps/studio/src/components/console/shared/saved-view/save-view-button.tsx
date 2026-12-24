import { Button } from '@code-whiskers/ui/components/button'
import { IconBookmark } from '@tabler/icons-react'
import { useState } from 'react'
import { type SaveViewProps, useSavedView } from './lib'
import { OpenedViewMenu } from './opened-view-menu'
import { ViewDialog } from './view-dialog'

/** Saves what the page shows; on a view someone opened, it says which one and updates it. */
export function SaveViewButton(props: SaveViewProps) {
  const view = useSavedView(props)
  const [isNaming, setNaming] = useState(false)

  return (
    <>
      {view.opened ? (
        <OpenedViewMenu
          opened={view.opened}
          isUpdating={view.isUpdating}
          onUpdate={view.update}
          onSaveAsNew={() => setNaming(true)}
        />
      ) : (
        <Button
          size="sm"
          variant="outline"
          onClick={() => setNaming(true)}
          className="max-md:size-control-sm max-md:px-0"
        >
          <IconBookmark className="size-3.5" stroke={1.75} />
          <span className="max-md:sr-only">Save view</span>
        </Button>
      )}
      <ViewDialog
        isOpen={isNaming}
        onClose={() => setNaming(false)}
        title="Save this view"
        description={`Opens again as it is now. ${view.words}.`}
        submitLabel="Save"
        initial={{ name: props.suggestion, isShared: false, installationId: null }}
        preferredTeam={view.scopeOwner}
        onSubmit={view.create}
      />
    </>
  )
}
