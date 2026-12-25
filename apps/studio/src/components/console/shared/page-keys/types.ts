export type JumpPart = 'start' | 'target'

export type KeyedMenuProps = {
  triggerRef: (button: HTMLElement | null) => void
}

export type KeyedMenus<Menu extends string> = {
  open: (menu: Menu) => void
  menuProps: (menu: Menu) => KeyedMenuProps
}
