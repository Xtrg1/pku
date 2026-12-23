import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { trash, type TrashItem } from '@/data/repos/trash'
import { strings } from '@/strings/en'
import { Button } from '@/ui/button'
import { ConfirmDialog } from '@/ui/dialog'
import { attempt, showToast } from '@/ui/toast'

const t = strings.trash

export function Component() {
  const items = useLiveQuery(() => trash.list())
  const [erasing, setErasing] = useState<TrashItem | 'all' | null>(null)
  if (!items) return null

  const restore = (item: TrashItem) =>
    attempt(async () => {
      await trash.restore(item)
      showToast(t.restored(item.title || strings.common.untitled))
    })

  return (
    <div className="max-w-3xl">
      <h1 className="font-serif text-3xl md:text-4xl">{t.title}</h1>
      <p className="mt-3 text-muted">{items.length > 0 ? t.intro : t.empty}</p>
      {items.length > 0 && (
        <>
          <Button className="mt-5" onClick={() => setErasing('all')}>
            {t.eraseAll}
          </Button>
          <ul className="mt-6 divide-y divide-line rounded-lg bg-graphite px-5">
            {items.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4">
                <div className="min-w-0">
                  <p className="font-serif text-lg leading-snug break-words">{item.title || strings.common.untitled}</p>
                  <p className="text-sm text-muted">{item.kind === 'topic' ? t.contents(item.topics, item.articles) : t.article}</p>
                </div>
                <div className="flex gap-2">
                  <Button onClick={() => void restore(item)}>{t.restore}</Button>
                  <Button variant="quiet" onClick={() => setErasing(item)}>
                    {t.erase}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
      <ConfirmDialog
        open={erasing !== null}
        title={erasing === 'all' ? t.eraseAllTitle : t.eraseTitle(erasing?.title || strings.common.untitled)}
        description={t.eraseBody}
        action={erasing === 'all' ? t.eraseAll : t.erase}
        onClose={() => setErasing(null)}
        onConfirm={() => void attempt(() => (erasing === 'all' ? trash.empty() : erasing ? trash.erase(erasing) : Promise.resolve()))}
      />
    </div>
  )
}
