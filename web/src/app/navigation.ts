import { Compass, type LucideIcon, SlidersHorizontal } from 'lucide-react'
import { strings } from '@/strings/en'

type NavItem = { to: string; label: string; shortLabel: string; icon: LucideIcon }

/** Only finished modules are listed here, so there is never a link that leads nowhere. */
export const navigation: NavItem[] = [
  { to: '/', label: strings.nav.home, shortLabel: strings.nav.homeShort, icon: Compass },
  { to: '/settings', label: strings.nav.settings, shortLabel: strings.nav.settings, icon: SlidersHorizontal },
]
