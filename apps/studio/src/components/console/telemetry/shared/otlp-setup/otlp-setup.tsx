import { buttonVariants } from '@code-whiskers/ui/components/button'
import { Skeleton } from '@code-whiskers/ui/components/skeleton'
import { Link } from '@tanstack/react-router'
import { EmptyState } from '@/components/shared/empty-state'
import { CodeText } from '@/components/shared/prose'
import { INLINE_LINK } from '@/components/shared/text-link'
import { CodeBlock, otlpEnv, PROTOBUF_ONLY_NOTE } from '../../../shared/project-setup'
import { type OtlpSetupProps, useOtlpTarget } from './lib'

/** Only for a project that never sent anything: where to point an exporter, with a real key in it. */
export function OtlpSetup({ title, description }: OtlpSetupProps) {
  const target = useOtlpTarget()

  if (target.isLoading) {
    return <Skeleton className="mx-auto my-16 h-48 w-full max-w-[560px] rounded-xl" />
  }
  if (!target.project || !target.key) {
    return (
      <EmptyState
        title={title}
        description="Telemetry is sent with a project key. Create a project and its key comes with it."
        action={
          <Link to="/console/projects/new" className={buttonVariants({ size: 'sm' })}>
            Set up a project
          </Link>
        }
      />
    )
  }

  return (
    <EmptyState title={title} description={description}>
      <div className="flex w-full max-w-[660px] flex-col gap-3 text-left">
        <CodeBlock
          snippet={{
            label: 'OpenTelemetry environment',
            code: otlpEnv(target.origin, target.key.publicKey),
          }}
        />
        <p className="m-0 text-pretty text-2xs text-muted-foreground">
          <CodeText>{PROTOBUF_ONLY_NOTE}</CodeText> Telemetry lands in{' '}
          <Link
            to="/console/projects/$projectId"
            params={{ projectId: target.project.id }}
            className={INLINE_LINK}
          >
            {target.project.name}
          </Link>
          , whose key this is.
        </p>
      </div>
    </EmptyState>
  )
}
