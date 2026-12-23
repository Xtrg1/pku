import { useLiveQuery } from 'dexie-react-hooks'
import { FilePlus, FileText, Folder, type LucideIcon, Search } from 'lucide-react'
import { Dialog as Radix } from 'radix-ui'
import { type KeyboardEvent, useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { navigation } from '@/app/navigation'
import { articles } from '@/data/repos/articles'
import { topics } from '@/data/repos/topics'
import { type SearchHit, searchIndex } from '@/data/search'
import { useCreateArticle } from '@/features/article/create-article'
import { pathTo } from '@/features/wiki/topic-tree'
import { strings } from '@/strings/en'
import { cn } from '@/ui/cn'
import { closeSearch } from './search-state'

type Option = { key: string; title: string; detail?: string; excerpt?: string; icon: LucideIcon; run: () => void }

export default function SearchDialog() {
  const [query, setQuery] = useState('')
  const [hits, setHits] = useState<{ query: string; list: SearchHit[] }>({ query: '', list: [] })
  const [active, setActive] = useState(0)
  const navigate = useNavigate()
  const create = useCreateArticle()
  const base = useLiveQuery(async () => ({ topics: await topics.all(), recent: await articles.recentlyOpened(5) }))

  useEffect(() => {
    let current = true
    const timer = setTimeout(() => {
      void searchIndex.search(query).then((list) => {
        if (!current) return
        setHits({ query, list })
        setActive(0)
      })
    }, 80)
    return () => {
      current = false
      clearTimeout(timer)
    }
  }, [query])

  const go = (to: string) => () => void navigate(to)
  const place = (id: string | null) =>
    pathTo(base?.topics ?? [], id).map((t) => t.title).join(' / ') || strings.common.unsorted

  const toOption = (hit: SearchHit): Option =>
    hit.kind === 'topic'
      ? { key: hit.id, title: hit.title, detail: hit.parentId ? place(hit.parentId) : undefined, icon: Folder, run: go(`/wiki/${hit.id}`) }
      : {
          key: hit.id, title: hit.title || strings.common.untitled, detail: place(hit.topicId), excerpt: hit.excerpt,
          icon: FileText, run: go(`/article/${hit.id}`),
        }

  const searching = query.trim() !== ''
  const options: Option[] = searching
    ? hits.list.map(toOption)
    : [
        { key: 'new', title: strings.home.newArticle, icon: FilePlus, run: () => void create(null) },
        ...navigation.map((n) => ({ key: n.to, title: n.label, icon: n.icon, run: go(n.to) })),
        ...(base?.recent ?? []).map((a) => ({
          key: a.id, title: a.title || strings.common.untitled, detail: place(a.topicId), icon: FileText, run: go(`/article/${a.id}`),
        })),
      ]

  function choose(option: Option | undefined) {
    if (!option) return
    closeSearch()
    option.run()
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
      event.preventDefault()
      // Enter can come before the list has caught up with the typing.
      if (hits.query === query) choose(options[active])
      else void searchIndex.search(query).then(([first]) => choose(first && toOption(first)))
      return
    }
    const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0
    if (!step || options.length === 0) return
    event.preventDefault()
    const next = (active + step + options.length) % options.length
    setActive(next)
    document.getElementById(`search-option-${next}`)?.scrollIntoView({ block: 'nearest' })
  }

  return (
    <Radix.Root open onOpenChange={(open) => !open && closeSearch()}>
      <Radix.Portal>
        <Radix.Overlay className="fixed inset-0 z-40 bg-black/65" />
        <Radix.Content
          aria-describedby={undefined}
          className="fixed inset-x-3 top-3 z-40 mx-auto flex max-h-[min(36rem,calc(100dvh-1.5rem))] max-w-2xl flex-col overflow-hidden rounded-xl border border-line bg-graphite shadow-2xl md:top-[12vh]"
        >
          <Radix.Title className="sr-only">{strings.search.title}</Radix.Title>
          <div className="flex items-center gap-3 border-b border-line px-4">
            <Search aria-hidden className="size-5 shrink-0 text-muted" />
            <input
              role="combobox" aria-expanded aria-controls="search-options" aria-autocomplete="list"
              aria-activedescendant={options[active] ? `search-option-${active}` : undefined}
              aria-label={strings.search.title} placeholder={strings.search.placeholder}
              value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={onKeyDown}
              className="h-14 w-full min-w-0 bg-transparent text-lg outline-none placeholder:text-muted"
            />
          </div>
          <div id="search-options" role="listbox" aria-label={searching ? strings.search.results : strings.search.actions} className="overflow-y-auto p-2 empty:hidden">
            {options.map((option, i) => (
              // Keyboard use goes through the input above, as the combobox pattern asks.
              // oxlint-disable-next-line jsx-a11y/click-events-have-key-events
              <div
                key={option.key} id={`search-option-${i}`} role="option" tabIndex={-1} aria-selected={i === active}
                onClick={() => choose(option)} onMouseMove={() => i !== active && setActive(i)}
                className={cn('flex cursor-pointer gap-3 rounded-lg px-3 py-2.5', i === active && 'bg-raised')}
              >
                <option.icon aria-hidden className={cn('mt-1 size-4 shrink-0 text-muted', i === active && 'text-violet')} />
                <div className="min-w-0">
                  <p className="leading-snug break-words">{option.title}</p>
                  {option.excerpt && <p className="mt-0.5 line-clamp-2 text-sm text-muted">{option.excerpt}</p>}
                  {option.detail && <p className="mt-0.5 truncate text-xs text-muted">{option.detail}</p>}
                </div>
              </div>
            ))}
          </div>
          {searching && hits.query === query && hits.list.length === 0 && (
            <p role="status" className="px-5 py-6 text-muted">
              {strings.search.nothing}
            </p>
          )}
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  )
}
