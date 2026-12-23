import { useLiveQuery } from 'dexie-react-hooks'
import { Search } from 'lucide-react'
import { lazy, Suspense, useEffect } from 'react'
import { NavLink, Outlet, ScrollRestoration, useMatches } from 'react-router'
import { settings } from '@/data/repos/settings'
import { openSearch, useSearchOpen } from '@/features/search/search-state'
import { strings } from '@/strings/en'
import { cn } from '@/ui/cn'
import { ToastRegion } from '@/ui/toast'
import { DeviceStatus } from './device-status'
import { navigation } from './navigation'
import { UpdatePrompt } from './update-prompt'

const SearchDialog = lazy(() => import('@/features/search/search-dialog'))

function useSearchShortcut() {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.shiftKey || event.altKey || event.code !== 'KeyK') return
      event.preventDefault()
      openSearch()
    }
    addEventListener('keydown', onKeyDown)
    return () => removeEventListener('keydown', onKeyDown)
  }, [])
}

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
    // Pages without a fixed title, such as an article, set their own.
    if (title) document.title = `${title} | PKU`
  }, [title])
}

export function AppShell() {
  useDisplaySettings()
  usePageTitle()
  useSearchShortcut()
  const searching = useSearchOpen()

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
        <button
          type="button"
          onClick={openSearch}
          className="mt-7 flex min-h-10 items-center gap-3 rounded-md border border-line px-3 text-muted transition-colors hover:border-control hover:text-text"
        >
          <Search aria-hidden className="size-[1.125rem]" />
          {strings.nav.search}
          <kbd className="ml-auto font-sans text-xs">Ctrl K</kbd>
        </button>
        <nav aria-label={strings.nav.label} className="mt-4 grid gap-1">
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
        <div className="flex items-center gap-4">
          <DeviceStatus compact />
          <button type="button" aria-label={strings.nav.search} onClick={openSearch} className="-my-2 -mr-2 grid size-10 place-content-center">
            <Search aria-hidden className="size-5" />
          </button>
        </div>
      </header>

      <main id="content" tabIndex={-1} className="min-w-0 px-5 pt-8 pb-28 outline-none md:px-12 md:pt-12 md:pb-16">
        <Outlet />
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

      {searching && (
        <Suspense>
          <SearchDialog />
        </Suspense>
      )}
      <ToastRegion />
      <UpdatePrompt />
      <ScrollRestoration />
    </div>
  )
}
