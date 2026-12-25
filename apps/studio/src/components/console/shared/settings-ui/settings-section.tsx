import { useId } from 'react'
import { Anchor, Section } from '@/components/shared/page'
import type { SettingsGroupProps, SettingsSectionProps } from './lib'

/** A heading over hairline rows; rows are `SettingField`s, or anything with its own padding. */
export function SettingsSection({
  id,
  title,
  description,
  actions,
  children,
}: SettingsSectionProps) {
  const section = (
    <Section title={title} description={description} actions={actions}>
      <div className="flex flex-col border-rule-soft border-t">{children}</div>
    </Section>
  )
  return id ? <Anchor id={id}>{section}</Anchor> : section
}

/** A named run of rows inside a section that holds more than one, which can both have a "Model". */
export function SettingsGroup({ title, description, children }: SettingsGroupProps) {
  const titleId = useId()
  return (
    <div role="group" aria-labelledby={titleId} className="flex flex-col pt-6">
      <div className="flex flex-col gap-0.5 border-rule-soft border-b pb-2.5">
        <h3 id={titleId} className="m-0 font-medium text-muted-foreground text-ui">
          {title}
        </h3>
        {description && (
          <p className="m-0 text-pretty text-2xs text-muted-foreground">{description}</p>
        )}
      </div>
      {children}
    </div>
  )
}
