import { Button } from '@code-whiskers/ui/components/button'
import { IconBookmark } from '@tabler/icons-react'
import { useRef, useState } from 'react'
import { type SaveViewProps, useSavedView } from './lib'
import { OpenedViewMenu } from './opened-view-menu'
import { ViewDialog } from './view-dialog'

/** Saves what the page shows; on a view someone opened, it says which one and updates it. */
export function SaveViewButton(props: SaveViewProps) {
  const view = useSavedView(props)
  const [isNaming, setNaming] = useState(false)
  // Saving turns the button into the menu of the saved query; the focus goes to whichever is there.
  const button = useRef<HTMLButtonElement>(null)

  return (
    <>
      {view.opened ? (
        <OpenedViewMenu
          ref={button}
          opened={view.opened}
          isUpdating={view.isUpdating}
          onUpdate={view.update}
          onSaveAsNew={() => setNaming(true)}
        />
      ) : (
        <Button
          ref={button}
          size="sm"
          variant="outline"
          onClick={() => setNaming(true)}
          className="max-md:size-control-sm max-md:px-0"
        >
          <IconBookmark className="size-3.5" stroke={1.75} />
          <span className="max-md:sr-only">Save query</span>
        </Button>
      )}
      <ViewDialog
        isOpen={isNaming}
        onClose={() => setNaming(false)}
        title="Save this query"
        description={`Opens again as it is now. ${view.words}.`}
        submitLabel="Save query"
        initial={{ name: props.suggestion, isShared: false, installationId: null }}
        preferredTeam={view.scopeOwner}
        returnTo={button}
        onSubmit={view.create}
      />
    </>
  )
}
