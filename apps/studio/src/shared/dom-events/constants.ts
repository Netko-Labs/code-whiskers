export const OVERLAY = '[role="menu"], [role="dialog"], [role="alertdialog"], [role="listbox"]'

/** What a page stands on. It can hold the focus, so that Tab and the arrows go on from the page. */
export const PAGE_GROUND = 'data-page-ground'

/** What a person does to a scroller, as opposed to what a script does to it. */
export const TAKES_HOLD = ['wheel', 'pointerdown', 'keydown'] as const

/** How a person sets something in motion, as opposed to reading on. */
export const PRESSES = ['keydown', 'pointerdown'] as const

export const FOCUSABLE_BY_SCRIPT = '[tabindex="-1"]'

/** What a press takes hold of. A menu keeps the items it does not mark at `tabindex="-1"`. */
export const CONTROL =
  'a, button, input, select, textarea, label, [role^="menuitem"], [role="option"], [tabindex="0"]'

/** How long the systems wait for the second half. iOS counts no taps, so time and place have to say. */
export const DOUBLE_CLICK_MS = 500
export const DOUBLE_TAP_PX = 30
