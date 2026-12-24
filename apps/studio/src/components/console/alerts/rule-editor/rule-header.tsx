import { Button } from '@code-whiskers/ui/components/button'
import { Link } from '@tanstack/react-router'
import { PageHeader } from '@/components/shared/page'
import { StateRing } from '@/components/shared/status'
import { QUIET_LINK } from '@/components/shared/text-link'
import { useBackToField } from '@/shared/dom-events'
import { TopbarActions } from '../../console-topbar'
import { alertRing } from '../../shared/ring-state'
import { useRuleMute } from '../shared/rule-mute'
import { RuleOutcome } from '../shared/rule-outcome'
import { RuleSentence } from '../shared/rule-sentence'
import { DeleteRuleDialog } from './delete-rule-dialog'
import {
  RULE_FORM_ID,
  type RuleHeaderProps,
  type RuleMetaProps,
  type UnsavedRuleProps,
} from './lib'

/** State, name, owner, and what became of its last alert, which leads to all of them. */
function RuleMeta({ rule, model }: RuleMetaProps) {
  const project = model.projects?.find(({ id }) => id === rule.defaultFor)
  return (
    <>
      <span className="text-foreground">{alertRing(rule).label}</span>
      <span>{rule.name}</span>
      {model.installations.length > 1 && <span>{rule.organization}</span>}
      {project && <span>came with {project.name}</span>}
      <Link to="/console/alerts/activity" search={{ rule: rule.id }} className={QUIET_LINK}>
        <RuleOutcome rule={rule} />
      </Link>
    </>
  )
}

function UnsavedRule({ model }: UnsavedRuleProps) {
  const ref = useBackToField()
  return (
    <div ref={ref} className="contents">
      <Button size="sm" variant="ghost" disabled={model.isSaving} onClick={model.discard}>
        Discard
      </Button>
      <Button size="sm" type="submit" form={RULE_FORM_ID} disabled={model.isSaving}>
        {model.isSaving ? 'Saving…' : 'Save'}
      </Button>
    </div>
  )
}

/** A rule's title is what it does, and rewrites itself as the fields below change. */
export function RuleHeader({ model, rule }: RuleHeaderProps) {
  const setMuted = useRuleMute()
  const isMuted = rule?.state === 'muted'

  return (
    <>
      <TopbarActions>
        {rule ? (
          model.isDirty && <UnsavedRule model={model} />
        ) : (
          <Button size="sm" type="submit" form={RULE_FORM_ID} disabled={model.isSaving}>
            {model.isSaving ? 'Creating…' : 'Create rule'}
          </Button>
        )}
      </TopbarActions>
      <PageHeader
        className="w-full max-w-[1200px]"
        lead={
          <span className="flex h-7 items-center">
            {rule ? (
              <StateRing {...alertRing(rule)} size="lg" />
            ) : (
              <StateRing state="dashed" size="lg" label="Not saved yet" />
            )}
          </span>
        }
        title={<RuleSentence parts={model.sentence} className="block max-w-[44rem]" />}
        meta={rule && <RuleMeta rule={rule} model={model} />}
        actions={
          rule && (
            <>
              <Button size="sm" variant="outline" onClick={() => setMuted(rule, !isMuted)}>
                {isMuted ? 'Arm' : 'Mute'}
              </Button>
              <DeleteRuleDialog rule={rule} />
            </>
          )
        }
      />
    </>
  )
}
