import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { Input } from '../src/components/input'
import { NativeSelect } from '../src/components/native-select'
import { Textarea } from '../src/components/textarea'

// iOS zooms the whole page into a field whose text is smaller than 16px, and stays there.
test.each([
  ['input', <Input key="input" className="text-xs" />],
  ['select', <NativeSelect key="select" />],
  ['textarea', <Textarea key="textarea" />],
])('the text of a %s is 16px under a finger, whatever its size is under a pointer', (_, field) => {
  expect(renderToStaticMarkup(field)).toContain('pointer-coarse:text-base')
})
