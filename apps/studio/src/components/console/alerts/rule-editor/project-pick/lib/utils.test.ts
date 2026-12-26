import { expect, test } from 'bun:test'
import { offeredProjects } from './utils'
import { PROJECTS_OFFERED } from './values'

const many = Array.from({ length: 60 }, (_, index) => ({
  id: String(index),
  name: `service-${String(index).padStart(2, '0')}`,
}))
const offer = (words = '', keptIds: string[] = []) => {
  const { offered, moreCount } = offeredProjects(many, { words, keptIds })
  return { names: offered.map(({ name }) => name), moreCount }
}

test('of many projects the first are offered by name, and how many more there are', () => {
  const { names, moreCount } = offer()
  expect(names).toHaveLength(PROJECTS_OFFERED)
  expect(names[0]).toBe('service-00')
  expect(moreCount).toBe(60 - PROJECTS_OFFERED)
})

test('those of the rule are there too, in their place, however far down the list', () => {
  const { names, moreCount } = offer('', ['55', '3'])
  expect(names).toHaveLength(PROJECTS_OFFERED + 2)
  expect(names.at(-1)).toBe('service-55')
  expect(moreCount).toBe(60 - PROJECTS_OFFERED - 2)
})

test('what is typed is looked for in every name, and finds nothing else', () => {
  expect(offer(' SERVICE-4 ', ['55'])).toEqual({
    names: many.slice(40, 50).map(({ name }) => name),
    moreCount: 0,
  })
  expect(offer('checkout', ['55'])).toEqual({ names: [], moreCount: 0 })
})
