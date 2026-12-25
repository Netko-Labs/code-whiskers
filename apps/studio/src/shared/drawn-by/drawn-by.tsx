import { isValidElement, type ReactElement, type ReactNode } from 'react'
import { renderPage } from '../render-page'
import type { Drawn } from './types'

/** Also those handed over as a prop, like the button a dialog opens from. */
function elementsIn(node: unknown): ReactElement<Record<string, unknown>>[] {
  if (Array.isArray(node)) return node.flatMap(elementsIn)
  if (!isValidElement<Record<string, unknown>>(node)) return []
  return [node, ...Object.values(node.props).flatMap(elementsIn)]
}

/**
 * For tests: the parts a component is made of, before they are drawn in turn. The server opens no
 * menu and no dialog, so this is how a test follows what a press leads to.
 */
export async function drawnBy<Props>(
  Component: (props: Props) => ReactNode,
  props: Props,
): Promise<Drawn> {
  let drawn: ReactNode
  const Probe = () => {
    drawn = Component(props)
    return null
  }
  await renderPage(<Probe />)
  const elements = elementsIn(drawn)
  return {
    propsOf<PartProps>(Part: (props: PartProps) => ReactNode, label?: string) {
      const found = elements.find(
        (element) => element.type === Part && (!label || element.props.children === label),
      )
      if (!found) throw new Error(`${Component.name} draws no ${label ?? Part.name}`)
      return found.props as PartProps
    },
  }
}
