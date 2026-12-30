import type { CSSProperties, ReactNode } from 'react'

export type Point = [number, number]

/** x and y in turns: a start point, then three points for every cubic. */
export type Curve = number[]

export type Transform = (x: number, y: number) => Point

export type CatTone = 'light' | 'dark'

export type CatExpressionName =
  | 'idle'
  | 'reviewing'
  | 'thinking'
  | 'found'
  | 'approved'
  | 'blocker'
  | 'sleeping'
  | 'confused'

export type Side = 'left' | 'right'

/** Center, radii and tilt. */
export type Ear = [x: number, y: number, rx: number, ry: number, tilt: number]

/** Its left half: the other one mirrors it. */
export type HalfArc = [x: number, y: number, cx: number, cy: number, topX: number, topY: number]

/** What a mood changes of the idle face. Left is the viewer's, and the right side mirrors it. */
export interface FaceMood {
  tilt?: number
  drop?: number
  ear?: Ear
  rightEar?: Ear
  dome?: HalfArc
  eye?: Curve
  rightEye?: Curve
  nose?: Point
  whiskers?: Curve[]
  rightWhiskers?: Curve[]
  chin?: HalfArc
  brow?: Curve
  rightBrow?: Curve
}

export interface FacePart {
  d: string
  /** What it turns, blinks or twitches around. */
  pivot: Point
}

export interface Face {
  ears: Record<Side, FacePart>
  head: string
  eyes: Record<Side, FacePart>
  nose: string
  whiskers: Record<Side, { d: string[]; pivot: Point }>
  chin: string
  brows: Partial<Record<Side, string>>
}

export interface CatPalette {
  ink: string
  paper: string
  accent: string
}

export interface MotionSpec {
  type?: 'translate' | 'rotate' | 'scale'
  values: string
  dur: string
  keyTimes?: string
}

export interface FaceMotion {
  /** The whole face, turning and scaling around its middle. */
  face: MotionSpec
  ears?: Record<Side, MotionSpec>
  eyes?: MotionSpec
  whiskers?: MotionSpec
}

export interface CatExpressionProps {
  expression?: CatExpressionName
  animated?: boolean
  size?: number | string
  tone?: CatTone
  ink?: string
  paper?: string
  accent?: string
  className?: string
  style?: CSSProperties
  label?: string
}

export interface MouseFaceProps {
  expression: CatExpressionName
  animated: boolean
}

export interface MovingProps {
  at: Point
  motion: MotionSpec | undefined
  /** Turns the other way: the right side of a pair. */
  isMirrored?: boolean
  children: ReactNode
}
