export const OVERLAY = '[role="menu"], [role="dialog"], [role="alertdialog"], [role="listbox"]'

/** What a page stands on. It can hold the focus, so that Tab and the arrows go on from the page. */
export const PAGE_GROUND = 'data-page-ground'

/** What a person does to a scroller, as opposed to what a script does to it. */
export const TAKES_HOLD = ['wheel', 'pointerdown', 'keydown'] as const

export const FOCUSABLE_BY_SCRIPT = '[tabindex="-1"]'
