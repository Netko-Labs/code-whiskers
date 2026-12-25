import { DEFAULT_BOT_HANDLE } from '@code-whiskers/studio-domain'
import { Button } from '@code-whiskers/ui/components/button'
import {
  FieldsSkeleton,
  SaveBar,
  SettingsGroup,
  SettingsSection,
  Unanswered,
} from '../../../shared/settings-ui'
import { AgentLimits } from './agent-limits'
import {
  CHECKER_MODEL,
  MENTION_MODEL,
  REVIEW_MODEL,
  reviewerWay,
  useReviewerSettingsForm,
  useReviewerTest,
} from './lib'
import { ModelField } from './model-field'
import { ProviderField } from './provider-field'
import { ProviderKeys } from './provider-keys'
import { TestResult } from './test-result'

/** Who reads the code: the values in force, who set each, and the keys they need. */
export function AiReviewer() {
  const form = useReviewerSettingsForm()
  const test = useReviewerTest()
  const handle = form.reviewer?.botHandle ?? DEFAULT_BOT_HANDLE

  return (
    <SettingsSection
      id="ai-reviewer"
      title="AI reviewer"
      description="Reads every push, wherever reviews are on. A change here counts within a minute."
      actions={
        <Button
          size="sm"
          variant="outline"
          title={
            form.isDirty
              ? 'Save first: it tests what the worker runs with'
              : 'Sends one tiny review through it, which costs a few tokens'
          }
          disabled={test.isRunning || !form.reviewer || form.isDirty}
          onClick={test.run}
        >
          {test.isRunning ? 'Testing…' : 'Test'}
        </Button>
      }
    >
      {test.result && <TestResult result={test.result} />}
      {form.isLoading ? (
        <FieldsSkeleton rows={6} />
      ) : form.isError ? (
        <Unanswered
          title="The reviewer settings did not load"
          description="The server did not answer. Reviews go on with what was saved."
          onRetry={form.retry}
        />
      ) : (
        <>
          {form.isWorkerSilent && (
            <p className="m-0 text-pretty border-rule-soft border-b py-3 text-muted-foreground text-ui">
              Whiskers did not say what it runs with, so only what is set here shows. An empty field
              runs on a value of its env.
            </p>
          )}
          <ProviderField
            form={form}
            field="provider"
            label="Provider"
            description={reviewerWay(form.providers.review)}
          />
          <ModelField form={form} spec={REVIEW_MODEL} />
          {form.providers.review === 'claude' && (
            <>
              <ModelField form={form} spec={CHECKER_MODEL} />
              <AgentLimits form={form} />
            </>
          )}
          <SettingsGroup
            title="Mentions and fixes"
            description={`One model answers both: a question to @${handle}, and @${handle} fix, which replies with a suggested change.`}
          >
            <ProviderField
              form={form}
              field="mentionProvider"
              label="Provider"
              description="May differ from the one that reviews"
            />
            <ModelField form={form} spec={MENTION_MODEL} />
          </SettingsGroup>
          <ProviderKeys form={form} />
          {form.isDirty && (
            <SaveBar
              isPending={form.isPending}
              error={form.error}
              onSave={form.save}
              onReset={form.reset}
            />
          )}
        </>
      )}
    </SettingsSection>
  )
}
