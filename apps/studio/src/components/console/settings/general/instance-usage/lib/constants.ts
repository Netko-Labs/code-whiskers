export const USAGE_DAYS = 30
/** Every fifth day is labelled, counting back from today. */
export const TICK_EVERY_DAYS = 5
/** Tiles are a share of a column's width, so the stripes join from one day to the next. */
export const NOT_COUNTED_STRIPES = {
  backgroundImage:
    'linear-gradient(to bottom right, var(--input) 0.5px, transparent 0.5px calc(50% - 0.5px), var(--input) calc(50% - 0.5px) calc(50% + 0.5px), transparent calc(50% + 0.5px) calc(100% - 0.5px), var(--input) calc(100% - 0.5px))',
  backgroundSize: '50% 8px',
}
