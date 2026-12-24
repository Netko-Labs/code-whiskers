import type { RefObject } from 'react'

export type KeydownHandler = (event: KeyboardEvent) => void
export type PointerDownHandler = (event: PointerEvent) => void
export type VisibilityHandler = () => void
export type ResizeHandler = () => void

export type ScrollTarget = RefObject<HTMLElement | null>
