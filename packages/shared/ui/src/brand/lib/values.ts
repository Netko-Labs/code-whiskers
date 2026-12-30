import type { CatExpressionName, CatPalette, CatTone, FaceMotion, MotionSpec, Point } from './types'

export const BRAND_NAME = 'CodeWhiskers'

export const CAT_VIEWBOX = '0 0 1024 1024'
export const FACE_CENTER: Point = [512, 512]

export const CAT_PALETTES: Record<CatTone, CatPalette> = {
  light: { ink: '#16161A', paper: '#F3EDE2', accent: '#D9442C' },
  dark: { ink: '#ECE7DD', paper: '#0E0F14', accent: '#C8402A' },
}

export const CAT_FILL_INK = 'var(--cw-ink)'
export const CAT_FILL_PAPER = 'var(--cw-bg)'
export const CAT_FILL_ACCENT = 'var(--cw-accent)'

const BLINK: MotionSpec = {
  type: 'scale',
  values: '1 1;1 1;1 0.08;1 1;1 1',
  keyTimes: '0;0.94;0.965;0.99;1',
  dur: '4.6s',
}
const TWITCH: MotionSpec = {
  values: '0;0;-5;3;0;0',
  keyTimes: '0;0.6;0.66;0.72;0.78;1',
  dur: '3.4s',
}
const BREATH: MotionSpec = { type: 'translate', values: '0 0;0 -10;0 0', dur: '3.6s' }

export const FACE_MOTIONS: Record<CatExpressionName, FaceMotion> = {
  idle: { face: BREATH, eyes: BLINK, whiskers: TWITCH },
  reviewing: {
    face: BREATH,
    eyes: {
      type: 'translate',
      values: '-16 0;16 0;16 0;-16 10;16 10;16 10;-16 0',
      keyTimes: '0;0.4;0.45;0.5;0.9;0.95;1',
      dur: '2.8s',
    },
    whiskers: { ...TWITCH, dur: '1.8s' },
  },
  thinking: {
    face: { values: '0;-4;0', dur: '3s' },
    ears: {
      left: { values: '0;0;-8;0;0', keyTimes: '0;0.3;0.38;0.46;1', dur: '3s' },
      right: { values: '0;0;-8;0;0', keyTimes: '0;0.6;0.68;0.76;1', dur: '3s' },
    },
    eyes: {
      type: 'translate',
      values: '0 0;-20 0;-20 0;20 0;20 0;0 0',
      keyTimes: '0;0.15;0.45;0.6;0.85;1',
      dur: '3s',
    },
  },
  found: {
    face: { values: '0;-3;0;0', keyTimes: '0;0.2;0.45;1', dur: '3s' },
    eyes: { ...BLINK, dur: '3.8s' },
    whiskers: { ...TWITCH, dur: '2.2s' },
  },
  approved: {
    face: { values: '-3;3;-3', dur: '1.6s' },
    whiskers: { values: '0;-6;0', dur: '0.8s' },
  },
  blocker: {
    face: {
      type: 'translate',
      values: '0 0;-8 0;8 0;-8 0;8 0;0 0;0 0',
      keyTimes: '0;0.05;0.1;0.15;0.2;0.25;1',
      dur: '2.4s',
    },
    eyes: { ...BLINK, dur: '3.2s' },
  },
  sleeping: { face: { type: 'scale', values: '1 1;1.015 1.04;1 1', dur: '4s' } },
  confused: {
    face: { values: '0;-8;-8;4;0', keyTimes: '0;0.2;0.5;0.7;1', dur: '3s' },
    eyes: BLINK,
    whiskers: TWITCH,
  },
}
