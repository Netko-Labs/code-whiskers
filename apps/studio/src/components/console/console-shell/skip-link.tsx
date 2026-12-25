import { focusPage, PAGE_BODY_ID } from '../shared/page-focus'

/** The first stop of the keyboard: past the nav and the top bar, into the page. */
export function SkipLink() {
  return (
    <a
      href={`#${PAGE_BODY_ID}`}
      onClick={(event) => {
        // Followed as a link it would put the id in the address, and the router reads that.
        event.preventDefault()
        focusPage()
      }}
      className="focus-ring -translate-y-16 fixed top-2 left-2 z-50 rounded-md bg-popover px-3 py-2 font-medium text-popover-foreground text-ui transition-transform focus-visible:translate-y-0 focus-visible:shadow-overlay"
    >
      Skip to content
    </a>
  )
}
