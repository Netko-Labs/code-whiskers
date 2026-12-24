import { expect, mock, test } from 'bun:test'
import type { ComponentProps, MouseEvent } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { Button } from '../src/components/button'

test('a button that turns itself off while it waits keeps the focus, and says it is off', () => {
  const waiting = renderToStaticMarkup(<Button disabled>Save</Button>)
  expect(waiting).toContain('aria-disabled="true"')
  expect(waiting).toContain('data-disabled')
  expect(waiting).not.toMatch(/\sdisabled=/)
})

test('a press of it does nothing, and does not send its form', () => {
  const save = mock()
  /** A browser makes a click of Enter and Space too, and of Enter in a field of the form. */
  const press = (disabled: boolean) => {
    let given: ComponentProps<'button'> = {}
    renderToStaticMarkup(
      <Button
        type="submit"
        disabled={disabled}
        onClick={save}
        render={(props) => {
          given = props
          return <span />
        }}
      />,
    )
    const click = { preventDefault: mock() }
    given.onClick?.(click as unknown as MouseEvent<HTMLButtonElement>)
    return click
  }

  expect(press(true).preventDefault).toHaveBeenCalled()
  expect(save).not.toHaveBeenCalled()
  expect(press(false).preventDefault).not.toHaveBeenCalled()
  expect(save).toHaveBeenCalledTimes(1)
})
