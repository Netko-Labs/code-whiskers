import type { CatExpressionProps } from './lib'
import { BRAND_NAME, CAT_VIEWBOX, paletteStyle } from './lib'
import { MouseFace } from './mouse-face'

export function CatExpression({
  expression = 'idle',
  animated = false,
  size = 112,
  tone = 'light',
  ink,
  paper,
  accent,
  className,
  style,
  label,
}: CatExpressionProps) {
  const isDecorative = label === ''

  return (
    <svg
      viewBox={CAT_VIEWBOX}
      width={size}
      height={size}
      role={isDecorative ? undefined : 'img'}
      aria-hidden={isDecorative || undefined}
      aria-label={isDecorative ? undefined : (label ?? `${BRAND_NAME} mouse, ${expression}`)}
      className={className}
      style={{ overflow: 'visible', ...paletteStyle(tone, { ink, paper, accent }), ...style }}
    >
      <MouseFace expression={expression} animated={animated} />
    </svg>
  )
}
