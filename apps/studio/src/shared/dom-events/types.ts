export type KeydownHandler = (event: KeyboardEvent) => void
export type PointerDownHandler = (event: PointerEvent) => void
export type VisibilityHandler = () => void

export type FocusState = Pick<Document, 'activeElement' | 'body'>

export type PointerClick = Pick<MouseEvent, 'detail' | 'timeStamp' | 'clientX' | 'clientY'>

export type HeldKey = Pick<KeyboardEvent, 'key' | 'repeat' | 'target'>
