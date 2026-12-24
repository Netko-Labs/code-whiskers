import { useRouter } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import type { NavSheetProps } from '../types'

/** Going anywhere closes it, from a link, a menu inside it or a shortcut. */
export function useMoreSheet(): NavSheetProps {
  const [isOpen, onOpenChange] = useState(false)
  const router = useRouter()

  useEffect(() => router.subscribe('onBeforeNavigate', () => onOpenChange(false)), [router])

  return { isOpen, onOpenChange }
}
