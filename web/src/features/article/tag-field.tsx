import { X } from 'lucide-react'
import { type KeyboardEvent, useState } from 'react'
import { Link } from 'react-router'
import { tags as tagsRepo } from '@/data/repos/tags'
import type { Tag } from '@/data/schemas/tag'
import { strings } from '@/strings/en'
import { fieldClass } from '@/ui/field'
import { attempt } from '@/ui/toast'

const t = strings.article

export function TagField({ articleId, tags, all }: { articleId: string; tags: Tag[]; all: Tag[] }) {
  const [name, setName] = useState('')

  function add() {
    const value = name.trim()
    if (!value) return
    setName('')
    void attempt(() => tagsRepo.addToArticle(articleId, value))
  }

  function onKeyDown(event: KeyboardEvent) {
    if ((event.key !== 'Enter' && event.key !== ',') || event.nativeEvent.isComposing) return
    event.preventDefault()
    add()
  }

  return (
    <div>
      {tags.length > 0 && (
        <ul className="mb-2 flex flex-wrap gap-2">
          {tags.map((tag) => (
            <li key={tag.id} className="flex max-w-full items-center rounded-full bg-raised pl-3 text-sm">
              <Link to={`/tag/${tag.id}`} className="min-w-0 py-1 break-words hover:underline">
                {tag.name}
              </Link>
              <button
                type="button" aria-label={t.removeTag(tag.name)}
                onClick={() => void attempt(() => tagsRepo.removeFromArticle(articleId, tag.id))}
                className="grid size-8 shrink-0 place-content-center rounded-full text-muted hover:text-text"
              >
                <X aria-hidden className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <input
        aria-label={t.addTag} placeholder={t.addTag} list="all-tags" maxLength={60} value={name}
        onChange={(e) => setName(e.target.value)} onKeyDown={onKeyDown} onBlur={add} className={fieldClass}
      />
      <datalist id="all-tags">
        {all.filter((a) => !tags.some((x) => x.id === a.id)).map((a) => (
          <option key={a.id} value={a.name}>{a.name}</option>
        ))}
      </datalist>
    </div>
  )
}
