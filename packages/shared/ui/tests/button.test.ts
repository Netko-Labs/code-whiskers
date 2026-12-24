import { expect, test } from 'bun:test'
import { buttonVariants } from '../src/components/button'

test('a link dressed as a button keeps its variant’s border, size and text', () => {
  const classes = buttonVariants({ variant: 'outline', size: 'xs' }).split(' ')
  expect(classes).toContain('border-border')
  expect(classes).not.toContain('border-transparent')
  expect(classes).toContain('text-xs')
  expect(classes).not.toContain('text-sm')
})
