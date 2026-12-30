import type { Point } from '@code-whiskers/ui/brand'

const TOUCH_MEMORY_MS = 1600

/** Follows the pointer over the whole page; a finger is forgotten a moment after it lifts. */
export function followPointer(onMove: (point: Point | null) => void): () => void {
  const listening = new AbortController()
  const { signal } = listening
  let forgetting: ReturnType<typeof setTimeout> | undefined
  const forget = () => onMove(null)
  const move = ({ pageX, pageY }: PointerEvent) => {
    clearTimeout(forgetting)
    onMove([pageX, pageY])
  }

  document.addEventListener('pointermove', move, { signal, passive: true })
  document.addEventListener('pointerdown', move, { signal, passive: true })
  document.addEventListener('pointercancel', forget, { signal })
  document.documentElement.addEventListener('pointerleave', forget, { signal })
  document.addEventListener(
    'pointerup',
    ({ pointerType }) => {
      if (pointerType !== 'mouse') forgetting = setTimeout(forget, TOUCH_MEMORY_MS)
    },
    { signal },
  )
  return () => {
    clearTimeout(forgetting)
    listening.abort()
  }
}

/** Tells while the button is pointed at with a mouse, or focused from the keyboard. */
export function watchButton(
  button: HTMLButtonElement,
  onCall: (isCalled: boolean) => void,
): () => void {
  const listening = new AbortController()
  const { signal } = listening
  let isOver = false
  let isFocused = false
  const tell = (change: { over?: boolean; focused?: boolean }) => {
    isOver = change.over ?? isOver
    isFocused = change.focused ?? isFocused
    onCall(isOver || isFocused)
  }

  button.addEventListener(
    'pointerenter',
    ({ pointerType }) => tell({ over: pointerType === 'mouse' }),
    { signal },
  )
  button.addEventListener('pointerleave', () => tell({ over: false }), { signal })
  button.addEventListener('focus', () => tell({ focused: button.matches(':focus-visible') }), {
    signal,
  })
  button.addEventListener('blur', () => tell({ focused: false }), { signal })
  return () => listening.abort()
}

export function watchSize(onChange: () => void): () => void {
  const root = document.documentElement
  let size = `${root.clientWidth} ${root.clientHeight}`
  const check = () => {
    const next = `${root.clientWidth} ${root.clientHeight}`
    if (next === size) return
    size = next
    onChange()
  }
  // The height of the window is no element's: only the window tells when it changes
  window.addEventListener('resize', check)
  return () => window.removeEventListener('resize', check)
}
