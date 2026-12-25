export type JumpPart = 'start' | 'target'

export type KeyedMenuProps = {
  triggerRef: (button: HTMLElement | null) => void
  /** Its button may be scrolled out of view: the menu shows at that edge then. */
  sticky: boolean
}

export type KeyedMenus<Menu extends string> = {
  open: (menu: Menu) => void
  menuProps: (menu: Menu) => KeyedMenuProps
}
