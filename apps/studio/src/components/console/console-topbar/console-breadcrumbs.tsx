import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@code-whiskers/ui/components/breadcrumb'
import { cn } from '@code-whiskers/ui/lib/utils'
import { Fragment } from 'react'
import { CrumbLink } from './crumb-link'
import type { ConsoleBreadcrumbsProps } from './lib'

/** A phone has room for the page's name alone; the back button stands in for the trail. */
export function ConsoleBreadcrumbs({ crumbs }: ConsoleBreadcrumbsProps) {
  return (
    <Breadcrumb className="min-w-0">
      <BreadcrumbList className="flex-nowrap gap-1 text-ui">
        {crumbs.map((crumb, index) => {
          const isLast = index === crumbs.length - 1
          const isLink = crumb.section !== undefined || crumb.to !== undefined
          const label = cn('truncate', crumb.isMono && 'font-mono text-xs')
          return (
            <Fragment key={`${index}-${crumb.label}`}>
              {index > 0 && <BreadcrumbSeparator className="text-faint max-md:hidden" />}
              <BreadcrumbItem className={cn('min-w-0 animate-enter', !isLast && 'max-md:hidden')}>
                {isLast && crumb.isHeading ? (
                  <h1 className={cn(label, 'm-0 font-semibold text-foreground')}>{crumb.label}</h1>
                ) : isLast ? (
                  <BreadcrumbPage className={cn(label, 'font-medium')}>
                    {crumb.label}
                  </BreadcrumbPage>
                ) : isLink ? (
                  <BreadcrumbLink className={label} render={<CrumbLink crumb={crumb} />}>
                    {crumb.label}
                  </BreadcrumbLink>
                ) : (
                  <span className={cn(label, 'text-muted-foreground')}>{crumb.label}</span>
                )}
              </BreadcrumbItem>
            </Fragment>
          )
        })}
      </BreadcrumbList>
    </Breadcrumb>
  )
}
