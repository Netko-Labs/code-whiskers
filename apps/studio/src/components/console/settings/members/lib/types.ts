import type { RingState } from '@/components/shared/status'
import type { Installation, Member } from '@/integrations/studio-api'

export type MemberDirectory = {
  members: Member[]
  viewerId: string | undefined
  isLoading: boolean
  isError: boolean
  retry: () => void
}

export type MemberPresence = {
  state: RingState
  text: string
}

export type MemberListProps = {
  directory: MemberDirectory
}

export type MemberRowProps = {
  member: Member
  isViewer: boolean
}

export type MembersAccessProps = {
  accounts: Installation[]
}
