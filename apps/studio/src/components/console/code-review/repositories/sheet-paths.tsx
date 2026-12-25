import { PATH_LIST, type SheetPathsProps, usePathListEditor } from './lib'
import { PathList } from './path-list'
import { PathListForm } from './path-list-form'

/** A list of paths in the sheet: a line of its own that opens the editor under it. */
export function SheetPaths({ list, repository, onChange }: SheetPathsProps) {
  const editor = usePathListEditor(true)

  return (
    <div className="flex flex-col gap-3 border-rule-soft border-b py-3">
      <span className="flex items-center justify-between gap-4 text-ui">
        <span className="shrink-0">What {PATH_LIST[list].what}</span>
        <PathList list={list} repository={repository} editor={editor} />
      </span>
      {editor.isEditing && (
        <PathListForm
          list={list}
          repository={repository}
          onChange={onChange}
          onClose={editor.close}
          isLabelHidden
        />
      )}
    </div>
  )
}
