import { CAT_PALETTES } from '@code-whiskers/ui/brand'

export const { ink: INK, paper: PAPER, accent: VERMILION } = CAT_PALETTES.light
export const GROUNDS = [PAPER, '#EBE3D5'] as const
export const TILE_BACK = '#D8CEBC'
export const UNREAD = '#85837E'
export const FILE_NAME = '#9A978F'
export const CODE_HAIRLINE = '#34343B'

export const CODE_FONT = '"JetBrains Mono Variable", monospace'
export const NOTE_FONT = '"Inter Variable", sans-serif'
/** Characters: what the type size makes room for. */
export const LONGEST_LINE = 30

export const PHONE_WIDTH = 700
export const PHONE_COLUMNS = 3
export const TILE_WIDTH = 160
export const BOX_WIDTH = 440

export const READ_SECONDS = 3.6
export const HURRIED_READ_SECONDS = 0.75
export const FLIP_SECONDS = 0.46
export const WORRY_MS = 6000
