import type { CatalogModel } from '@/integrations/studio-api'
import { FACT_DOT } from '@/shared/facts'
import { NO_BREAK_SPACE } from '../constants'

export function matchesModel(model: CatalogModel, query: string): boolean {
  const needle = query.trim().toLowerCase()
  return !needle || `${model.id} ${model.name}`.toLowerCase().includes(needle)
}

function formatTokens(count: number): string {
  return count >= 1_000_000
    ? `${Math.round(count / 10_000) / 100}M`
    : `${Math.round(count / 1000)}k`
}

function formatPrice(input: number | null, output: number | null): string | null {
  if (input === null || output === null) return null
  return `$${input} / $${output}`
}

/**
 * Context, then USD per million tokens in / out, then the dearer rate past a context size. A line
 * only breaks between them: half a price reads as another price.
 */
export function modelSummary(model: CatalogModel): string {
  const price = formatPrice(model.inputCost, model.outputCost)
  const tier = model.tier && formatPrice(model.tier.inputCost, model.tier.outputCost)
  return [
    model.context && `${formatTokens(model.context)} context`,
    price && `${price} per M`,
    model.tier && tier && `${tier} past ${formatTokens(model.tier.contextOver)}`,
    model.isDeprecated && 'deprecated',
  ]
    .flatMap((fact) => (fact ? [fact.replaceAll(' ', NO_BREAK_SPACE)] : []))
    .join(FACT_DOT)
}
