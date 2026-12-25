import type { Integration } from '@/integrations/studio-api'
import { FACT_DOT } from '@/shared/facts'
import { KIND_HOST, KIND_LABEL } from './values'

/** The host says where an alert goes only when it is not the service's own. */
export const placeOf = ({ kind, urlHost }: Pick<Integration, 'kind' | 'urlHost'>): string =>
  urlHost === KIND_HOST[kind] ? KIND_LABEL[kind] : `${KIND_LABEL[kind]}${FACT_DOT}${urlHost}`
