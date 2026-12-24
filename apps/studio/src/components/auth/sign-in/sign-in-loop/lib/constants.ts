/** The mark cropped to its drawing: MOUSE_VIEWBOX_CROP as numbers, to place notes around it. */
export const MARK_BOX = { x: 40, y: 90, width: 1010, height: 800 } as const

/** Notes hang level with the ring this far above or below its middle, in the mark's units. */
export const NOTE_LEVEL = 290
/** A note's line runs sideways between these distances: from just off the brush to the text. */
export const LEADER_FROM = 204
export const LEADER_TO = 270

/** The brush holds its weight for longer than it thins. */
export const BRUSH_EASE = 1.5
/** Wide enough to uncover the whole brush, which is a filled shape and not a stroke. */
export const REVEAL_WIDTH = 130
/** The brush's round ends reach this many degrees past its arc. */
export const REVEAL_MARGIN = 9

export const FIRST_STROKE_MS = 250
export const STROKE_EVERY_MS = 950
/** The note arrives while its stroke comes to rest. */
export const NOTE_AFTER_MS = 420
