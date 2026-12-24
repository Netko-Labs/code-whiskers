import { GuideNotes } from './guide-notes'
import { GuidePane } from './guide-pane'
import type { ProjectGuideProps } from './lib'
import { PlatformPicker } from './platform-picker'

/** One column: what it runs on, the steps, the wait for the first event, what to do next. */
export function ProjectGuide({ project, platform, onPlatform }: ProjectGuideProps) {
  return (
    <div className="flex flex-col gap-6">
      <PlatformPicker value={platform} onChange={onPlatform} />
      <GuidePane project={project} platform={platform} />
      <GuideNotes platform={platform} onPlatform={onPlatform} />
    </div>
  )
}
