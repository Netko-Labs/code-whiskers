export type KeydownHandler = (event: KeyboardEvent) => void
export type PointerDownHandler = (event: PointerEvent) => void
export type VisibilityHandler = () => void

export type FocusState = Pick<Document, 'activeElement' | 'body'>
