import { useState } from 'react'
import type { KeyedMenus } from '../types'
import { createKeyedMenus } from '../utils'

export function useKeyedMenus<Menu extends string>(): KeyedMenus<Menu> {
  const [menus] = useState(() => createKeyedMenus<Menu>())
  return menus
}
