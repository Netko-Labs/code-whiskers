/**
 * Props of the one link that fills a `DataRow`, for rows that hold other controls too: those go
 * beside it with `relative z-10`, since a link cannot contain them.
 */
export const ROW_LINK = {
  'data-slot': 'data-row',
  className:
    'outline-none after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-ring',
} as const
