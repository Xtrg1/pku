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
    hydrateFallbackElement: <></>,
    children: [
      { path: '/', element: <CommandCenterPage />, handle: { title: strings.home.title } },
      { path: '/wiki/:topicId?', lazy: () => import('@/features/wiki/wiki-page'), handle: { title: strings.wiki.title } },
      { path: '/tag/:tagId', lazy: () => import('@/features/wiki/tag-page'), handle: { title: strings.article.tags } },
      { path: '/article/:id', lazy: () => import('@/features/article/article-page') },
      { path: '/trash', lazy: () => import('@/features/trash/trash-page'), handle: { title: strings.trash.title } },
      { path: '/settings', element: <SettingsPage />, handle: { title: strings.settings.title } },
      { path: '*', element: <NotFound />, handle: { title: strings.errors.notFound } },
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
