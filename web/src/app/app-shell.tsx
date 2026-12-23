import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect } from 'react'
import { NavLink, Outlet, ScrollRestoration, useMatches } from 'react-router'
import { settings } from '@/data/repos/settings'
import { strings } from '@/strings/en'
import { cn } from '@/ui/cn'
import { DeviceStatus } from './device-status'
import { navigation } from './navigation'
import { UpdatePrompt } from './update-prompt'

function useDisplaySettings() {
  const current = useLiveQuery(() => settings.get())
  useEffect(() => {
    if (!current) return
    document.documentElement.dataset.textSize = current.textSize
    document.documentElement.dataset.reduceMotion = String(current.reduceMotion)
  }, [current])
}

function usePageTitle() {
  const handle = useMatches().at(-1)?.handle as { title?: string } | undefined
  const title = handle?.title
  useEffect(() => {
    document.title = title ? `${title} | PKU` : 'PKU'
  }, [title])
}

export function AppShell() {
  useDisplaySettings()
  usePageTitle()

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[15.5rem_1fr]">
      <a
        href="#content"
        className="sr-only z-30 rounded-md bg-violet-deep px-4 py-2 text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        {strings.nav.skip}
      </a>

      <aside className="sticky top-0 hidden h-dvh flex-col bg-graphite px-3 py-6 md:flex">
        <p className="px-3 font-serif text-lg leading-snug">{strings.appName}</p>
        <nav aria-label={strings.nav.label} className="mt-8 grid gap-1">
          {navigation.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                cn(
                  'flex min-h-10 items-center gap-3 rounded-md px-3 text-muted transition-colors hover:text-text',
                  isActive && 'bg-raised font-medium text-text [&_svg]:text-violet',
                )
              }
            >
              <Icon aria-hidden className="size-[1.125rem]" />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto px-3">
          <DeviceStatus />
        </div>
      </aside>

      <header className="flex items-center justify-between bg-graphite px-5 pt-[calc(env(safe-area-inset-top)+0.875rem)] pb-3.5 md:hidden">
        <p className="font-serif">{strings.appName}</p>
        <DeviceStatus compact />
      </header>

      <main id="content" tabIndex={-1} className="min-w-0 px-5 pt-8 pb-28 outline-none md:px-12 md:pt-12 md:pb-16">
        <div className="max-w-4xl">
          <Outlet />
        </div>
      </main>

      <nav
        aria-label={strings.nav.label}
        className="fixed inset-x-0 bottom-0 z-10 flex border-t border-line bg-graphite pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {navigation.map(({ to, shortLabel, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              cn('grid min-h-15 flex-1 place-content-center justify-items-center gap-1 text-xs text-muted', isActive && 'text-text [&_svg]:text-violet')
            }
          >
            <Icon aria-hidden className="size-5" />
            {shortLabel}
          </NavLink>
        ))}
      </nav>

      <UpdatePrompt />
      <ScrollRestoration />
    </div>
  )
}
