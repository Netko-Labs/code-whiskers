import { expect, spyOn, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import * as keys from '@/shared/single-keys'
import { ShortcutButton } from './shortcut-button'

test('turning letters off keeps named keys and combinations on a plain button', () => {
  const setting = spyOn(keys, 'useSingleKeys').mockReturnValue({ isOn: false, setOn: () => {} })
  try {
    const html = renderToStaticMarkup(
      <ShortcutButton isPlain type="button" aria-keyshortcuts="z Escape ArrowLeft Control+z">
        Undo
      </ShortcutButton>,
    )
    expect(html).toContain('aria-keyshortcuts="Escape ArrowLeft Control+z"')
  } finally {
    setting.mockRestore()
  }
})
