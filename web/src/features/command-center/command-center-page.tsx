import { useLiveQuery } from 'dexie-react-hooks'
import { FilePlus, FolderPlus, Search } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { articles } from '@/data/repos/articles'
import { settings } from '@/data/repos/settings'
import { topics } from '@/data/repos/topics'
import { useCreateArticle } from '@/features/article/create-article'
import { openSearch } from '@/features/search/search-state'
import { countArticles } from '@/features/wiki/topic-tree'
import { strings } from '@/strings/en'
import { Button } from '@/ui/button'
import { NameDialog } from '@/ui/name-dialog'
import { attempt } from '@/ui/toast'

const t = strings.home
const BACKUP_REMINDER_AFTER = 7 * 24 * 60 * 60 * 1000

async function load() {
  const [allTopics, allArticles, recent, { lastBackupAt }] = await Promise.all([
    topics.all(), articles.all(), articles.recentlyOpened(6), settings.get(),
  ])
  const counts = countArticles(allTopics, allArticles)
  const newest = allArticles[0]?.updatedAt ?? 0
  return {
    recent,
    disciplines: allTopics.filter((x) => x.parentId === null).map((x) => ({ id: x.id, title: x.title, count: counts.get(x.id) ?? 0 })),
    favorites: [
      ...allTopics.filter((x) => x.favorite).map((x) => ({ to: `/wiki/${x.id}`, title: x.title })),
      ...allArticles.filter((x) => x.favorite).map((x) => ({ to: `/article/${x.id}`, title: x.title })),
    ],
    needsBackup:
      allArticles.length > 0 && newest > (lastBackupAt ?? 0) && Date.now() - (lastBackupAt ?? 0) > BACKUP_REMINDER_AFTER,
  }
}

function Block({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="min-w-0">
      <h2 id={id} className="text-lg font-semibold">
        {title}
      </h2>
      <div className="mt-2">{children}</div>
    </section>
  )
}

function Links({ items, empty }: { items: { to: string; title: string }[]; empty: string }) {
  if (items.length === 0) return <p className="max-w-[40ch] text-muted">{empty}</p>
  return (
    <ul className="-mx-3">
      {items.map(({ to, title }) => (
        <li key={to}>
          <Link to={to} className="block rounded-md px-3 py-2 font-serif text-lg leading-snug break-words transition-colors hover:bg-graphite">
            {title || strings.common.untitled}
          </Link>
        </li>
      ))}
    </ul>
  )
}

export function CommandCenterPage() {
  const data = useLiveQuery(load)
  const create = useCreateArticle()
  const navigate = useNavigate()
  const [adding, setAdding] = useState(false)

  return (
    <div className="max-w-4xl">
      <h1 className="font-serif text-3xl md:text-4xl">{t.title}</h1>
      <div className="mt-6 flex flex-wrap gap-3">
        <Button variant="primary" onClick={() => void create(null)}>
          <FilePlus aria-hidden className="size-4" />
          {t.newArticle}
        </Button>
        <Button onClick={openSearch}>
          <Search aria-hidden className="size-4" />
          {strings.nav.search}
        </Button>
        <Button onClick={() => setAdding(true)}>
          <FolderPlus aria-hidden className="size-4" />
          {t.newDiscipline}
        </Button>
      </div>

      {data && (
        <>
          {data.needsBackup && (
            <div className="mt-8 flex flex-wrap items-center justify-between gap-x-8 gap-y-3 rounded-lg border border-line bg-graphite px-5 py-4">
              <div className="max-w-[56ch]">
                <p className="font-medium">{t.backupTitle}</p>
                <p className="text-sm text-muted">{t.backupBody}</p>
              </div>
              <Link to="/settings#backup" className="text-blue underline underline-offset-4">
                {t.backupAction}
              </Link>
            </div>
          )}
          <div className="mt-10 grid gap-10 sm:grid-cols-2 sm:gap-12">
            <Block id="recent" title={t.recent}>
              <Links items={data.recent.map((a) => ({ to: `/article/${a.id}`, title: a.title }))} empty={t.recentEmpty} />
            </Block>
            <Block id="favorites" title={t.favorites}>
              <Links items={data.favorites} empty={t.favoritesEmpty} />
            </Block>
          </div>
          <div className="mt-12">
            <Block id="disciplines" title={t.disciplines}>
              <ul className="-mx-3 gap-x-6 sm:columns-2">
                {data.disciplines.map(({ id, title, count }) => (
                  <li key={id} className="break-inside-avoid">
                    <Link to={`/wiki/${id}`} className="flex items-baseline justify-between gap-4 rounded-md px-3 py-2 transition-colors hover:bg-graphite">
                      <span className="min-w-0 font-serif text-xl leading-snug break-words">{title}</span>
                      {count > 0 && <span className="shrink-0 text-sm text-muted">{strings.wiki.count(count)}</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            </Block>
          </div>
        </>
      )}
      {adding && (
        <NameDialog
          title={t.newDiscipline} action={strings.wiki.create} maxLength={200} onClose={() => setAdding(false)}
          onSubmit={(name) =>
            void attempt(async () => {
              const made = await topics.create(name, null)
              void navigate(`/wiki/${made.id}`)
            })
          }
        />
      )}
    </div>
  )
}
