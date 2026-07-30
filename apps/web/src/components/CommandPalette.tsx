import { Command, useTheme, type CommandItem } from '@lumora/ui'
import {
  BarChart3,
  Bell,
  BookOpen,
  LayoutDashboard,
  LogOut,
  Moon,
  NotebookPen,
  Palette,
  Sparkles,
  Sun,
  User,
  UserCog,
} from 'lucide-react'
import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'

import { useAuth } from '../features/auth/AuthProvider'

const DESTINATIONS = [
  { path: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, keywords: ['home'] },
  { path: '/learn', label: 'Learn', icon: BookOpen, keywords: ['roadmap', 'paths', 'curriculum'] },
  { path: '/tutor', label: 'Tutor', icon: Sparkles, keywords: ['ai', 'chat', 'ask'] },
  { path: '/workspace', label: 'Workspace', icon: NotebookPen, keywords: ['notes', 'highlights'] },
  { path: '/analytics', label: 'Analytics', icon: BarChart3, keywords: ['progress', 'stats'] },
  {
    path: '/settings/profile',
    label: 'Profile settings',
    icon: User,
    keywords: ['name', 'avatar'],
  },
  {
    path: '/settings/account',
    label: 'Account settings',
    icon: UserCog,
    keywords: ['email', 'password', 'delete'],
  },
  {
    path: '/settings/appearance',
    label: 'Appearance settings',
    icon: Palette,
    keywords: ['theme', 'dark', 'light', 'density'],
  },
  {
    path: '/settings/notifications',
    label: 'Notification settings',
    icon: Bell,
    keywords: ['email', 'reminders'],
  },
] as const

/**
 * The ⌘K palette (`planner.md` Step 2.9): go anywhere, toggle the theme, log out.
 *
 * The keyboard shortcut lives in `AppLayout` so the palette itself stays a plain
 * controlled component.
 */
export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate()
  const { resolved, setMode } = useTheme()
  const { signOut } = useAuth()

  const items = useMemo<CommandItem[]>(() => {
    const go = (path: string) => () => {
      onClose()
      void navigate(path)
    }

    const destinations: CommandItem[] = DESTINATIONS.map((destination) => ({
      id: destination.path,
      label: destination.label,
      icon: destination.icon,
      keywords: [...destination.keywords],
      group: destination.path.startsWith('/settings') ? 'Settings' : 'Go to',
      onSelect: go(destination.path),
    }))

    return [
      ...destinations,
      {
        id: 'theme',
        label: resolved === 'dark' ? 'Switch to light mode' : 'Switch to dark mode',
        icon: resolved === 'dark' ? Sun : Moon,
        keywords: ['theme', 'dark', 'light', 'appearance'],
        group: 'Actions',
        onSelect: () => {
          setMode(resolved === 'dark' ? 'light' : 'dark')
          onClose()
        },
      },
      {
        id: 'logout',
        label: 'Log out',
        icon: LogOut,
        keywords: ['sign out', 'exit'],
        group: 'Actions',
        onSelect: () => {
          onClose()
          // Leave the guarded route before the session goes, or the guard
          // bounces the learner through `/login?next=…` on the way out.
          void navigate('/', { replace: true })
          void signOut()
        },
      },
    ]
  }, [navigate, onClose, resolved, setMode, signOut])

  return <Command open={open} onClose={onClose} items={items} placeholder="Search Lumora…" />
}
