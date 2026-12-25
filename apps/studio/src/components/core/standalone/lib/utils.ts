import { BRAND_NAME } from '@code-whiskers/ui/brand'

export function tabNameOf(title: string): string {
  return title.startsWith(BRAND_NAME) ? title : `${title} · ${BRAND_NAME}`
}
