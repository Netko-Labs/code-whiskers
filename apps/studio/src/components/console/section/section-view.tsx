import { ReleaseList } from '../releases'
import type { SectionViewProps } from './lib'

export function SectionView({ tab, filters }: SectionViewProps) {
  return <ReleaseList tab={tab} filters={filters} />
}
