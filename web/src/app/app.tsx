import { useEffect, useState } from 'react'
import { createBrowserRouter, RouterProvider } from 'react-router'
import { db } from '@/data/db'
import { CommandCenterPage } from '@/features/command-center/command-center-page'
import { SettingsPage } from '@/features/settings/settings-page'
import { strings } from '@/strings/en'
import { AppShell } from './app-shell'
import { NotFound, RouteError, StorageBlocked } from './error-screens'

const router = createBrowserRouter([
  {
    element: <AppShell />,
    errorElement: <RouteError />,
    children: [
      { path: '/', element: <CommandCenterPage />, handle: { title: strings.home.title } },
      { path: '/settings', element: <SettingsPage />, handle: { title: strings.settings.title } },
      { path: '*', element: <NotFound /> },
    ],
  },
])

export function App() {
  const [storage, setStorage] = useState<'opening' | 'ready' | 'blocked'>('opening')

  useEffect(() => {
    db.open().then(
      () => setStorage('ready'),
      () => setStorage('blocked'),
    )
  }, [])

  if (storage === 'opening') return null
  if (storage === 'blocked') return <StorageBlocked />
  return <RouterProvider router={router} />
}
