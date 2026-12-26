/**
 * Name and way out share the first line of a narrow list and the state runs below them; in a wide
 * one they are columns, of fixed width because every row is a grid of its own.
 */
export const ROW_GRID =
  'grid grid-cols-[1rem_minmax(0,1fr)_auto] gap-y-0 @min-2xl/list:grid-cols-[1rem_7.5rem_minmax(0,1fr)_7rem_7rem] @min-4xl/list:grid-cols-[1rem_9rem_minmax(0,1fr)_8.5rem_9rem]'

export const ROW_STATE =
  'col-span-2 col-start-2 row-start-2 min-w-0 text-pretty text-muted-foreground @max-2xl/list:text-2xs @min-2xl/list:col-span-1 @min-2xl/list:col-start-3 @min-2xl/list:row-start-1'

export const ROW_SEEN = 'text-right @min-2xl/list:col-start-4 @min-2xl/list:row-start-1'

export const ROW_ACTION =
  'col-start-3 row-start-1 justify-self-end @min-2xl/list:col-start-5 @min-2xl/list:row-start-1 @min-2xl/list:self-center'

/** A button is as tall as the name and the state together, so there it stands beside both. */
export const ROW_STEP = `${ROW_ACTION} row-span-2 -my-0.5 self-center @min-2xl/list:row-span-1`

/** Too wide to stand beside the name on a phone: there it comes after the sentence. */
export const ROW_WIDE_STEP =
  'col-start-2 row-start-3 mt-1.5 justify-self-start @min-2xl/list:col-start-5 @min-2xl/list:row-start-1 @min-2xl/list:-my-0.5 @min-2xl/list:self-center @min-2xl/list:justify-self-end'
