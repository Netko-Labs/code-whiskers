import { expect, test } from 'bun:test'
import { newFace, stepFace } from './face-motion'
import { SHAPE_LENGTH, SHAPES } from './face-shape'

test('every mood is the same curves, so any face can turn into any other', () => {
  for (const [mood, shape] of Object.entries(SHAPES)) {
    expect(shape, mood).toHaveLength(SHAPE_LENGTH)
    expect(shape.every(Number.isFinite), mood).toBe(true)
  }
})

test('a face arrives at its new mood and then rests', () => {
  const face = newFace('idle')
  let frames = 0
  while (stepFace(face, 1 / 60, 'found', [0.5, 0]) && frames < 600) frames++
  expect(frames).toBeLessThan(600)
  expect(face.shape).toEqual(SHAPES.found)
})
