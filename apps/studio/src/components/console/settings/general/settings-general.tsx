import { SettingsPage } from '../../shared/settings-ui'
import { InstanceProblems } from '../shared/instance-problems'
import { AiReviewer } from './ai-reviewer'
import { InstanceDetails } from './instance-details'
import { InstanceLimits } from './instance-limits'
import { InstanceStorage } from './instance-storage'
import { InstanceUsage } from './instance-usage'

/** In the order someone needs it: what is wrong, who reviews, what it may use, what it used. */
export function SettingsGeneral() {
  return (
    <SettingsPage>
      <InstanceProblems />
      <AiReviewer />
      <InstanceLimits />
      <InstanceUsage />
      <InstanceStorage />
      <InstanceDetails />
    </SettingsPage>
  )
}
