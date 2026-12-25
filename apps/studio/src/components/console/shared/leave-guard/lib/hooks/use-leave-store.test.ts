import { expect, test } from 'bun:test'
import { useLeaveStore } from './use-leave-store'

test('two forms left unsaved are one question, and the second asks once the first is saved', () => {
  const { add, isAsking } = useLeaveStore.getState()
  const saveModel = add('model')
  const saveLimits = add('limits')
  expect(['model', 'limits'].filter(isAsking)).toEqual(['model'])
  saveModel()
  expect(['model', 'limits'].filter(isAsking)).toEqual(['limits'])
  saveLimits()
  expect(['model', 'limits'].filter(isAsking)).toEqual([])
})
