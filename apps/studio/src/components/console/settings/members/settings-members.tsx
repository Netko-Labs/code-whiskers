import { SettingsPage } from '../../shared/settings-ui'
import { useInstallations } from '../shared/installations'
import { useMemberDirectory } from './lib'
import { MemberList } from './member-list'
import { MembersAccess } from './members-access'

export function SettingsMembers() {
  const directory = useMemberDirectory()
  const { approved } = useInstallations()

  return (
    <SettingsPage>
      <div className="flex flex-col gap-5">
        <p className="m-0 text-pretty text-ui">
          Every member sees everything on this instance and can change any of its settings.
        </p>
        <MemberList directory={directory} />
      </div>
      {approved.length > 0 && <MembersAccess accounts={approved} />}
    </SettingsPage>
  )
}
