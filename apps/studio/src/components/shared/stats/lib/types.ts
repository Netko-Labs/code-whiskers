import type { Tone } from '@/components/shared/status'

export type NumberFormat = (value: number) => string

export type SparklineProps = {
  values: number[]
  width?: number
  height?: number
  tone?: Tone
  variant?: 'line' | 'bars'
  /** Bars only: what a full bar stands for, so rows of a list share one scale. */
  max?: number
  /** Read out instead of the drawing, e.g. "Events, last 24 hours". */
  label?: string
  className?: string
}

export type SparkLinePathsProps = {
  values: number[]
  width: number
  height: number
}

export type SparklineGeometry = {
  line: string
  area: string
}

export type SparkBar = {
  x: number
  y: number
  width: number
  height: number
}
