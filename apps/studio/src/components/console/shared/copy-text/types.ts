export type CopyButtonProps = {
  value: string
  /** Names it for whoever cannot see what it stands beside: "Copy DSN: Default". */
  what: string
  /** Without one it is only the icon, beside the value itself. */
  label?: string
  size?: 'xs' | 'sm'
  className?: string
}

export type Copier = {
  isCopied: boolean
  copy: () => void
}
