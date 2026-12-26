import { expect, test } from 'bun:test'
import { pathsWhere } from '@/shared/read-sources'
import { THEME_COLOR } from './lib'

const TOKENS = `${import.meta.dir}/../../../../../../packages/shared/ui/src/styles/tokens.css`

test('the bar above the page has the ground of the page, in either theme', async () => {
  const [light, dark] = [
    ...(await Bun.file(TOKENS).text()).matchAll(/ --background: (#\w+);/g),
  ].map(([, hex = '']) => hex)
  expect({ light, dark }).toEqual(THEME_COLOR)
})

test('a page has one color for it: the first one named would win over the rest', async () => {
  const named = (folder: string) => pathsWhere(folder, (text) => /['"]theme-color['"]/.test(text))
  expect(await named('routes')).toEqual(['sign-in.tsx'])
  expect(await named('components')).toEqual(['console/console-shell/theme-color.tsx'])
})
