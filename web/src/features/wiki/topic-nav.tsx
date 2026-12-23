import { ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { NavLink } from 'react-router'
import type { Topic } from '@/data/schemas/topic'
import { strings } from '@/strings/en'
import { cn } from '@/ui/cn'
import { buildTree, pathTo, type TopicNode } from './topic-tree'

const linkClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    'min-w-0 flex-1 rounded-md px-2 py-1.5 leading-snug break-words text-muted transition-colors hover:text-text',
    isActive && 'bg-raised text-text',
  )

type BranchProps = { nodes: TopicNode[]; open: Set<string>; toggle: (id: string) => void }

function Branch({ nodes, open, toggle }: BranchProps) {
  return (
    <ul>
      {nodes.map(({ topic, children }) => {
        const isOpen = open.has(topic.id)
        return (
          <li key={topic.id}>
            <div className="flex items-start">
              {children.length > 0 ? (
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-label={isOpen ? strings.wiki.collapse(topic.title) : strings.wiki.expand(topic.title)}
                  onClick={() => toggle(topic.id)}
                  className="grid size-8 shrink-0 place-content-center rounded-md text-muted hover:text-text"
                >
                  <ChevronRight aria-hidden className={cn('size-4 transition-transform', isOpen && 'rotate-90')} />
                </button>
              ) : (
                <span className="w-8 shrink-0" />
              )}
              <NavLink to={`/wiki/${topic.id}`} className={linkClass}>
                {topic.title}
              </NavLink>
            </div>
            {isOpen && children.length > 0 && (
              <div className="ml-3.5">
                <Branch nodes={children} open={open} toggle={toggle} />
              </div>
            )}
          </li>
        )
      })}
    </ul>
  )
}

export function TopicNav({ topics, activeId, unsorted }: { topics: Topic[]; activeId: string | null; unsorted: number }) {
  // Remembers only what the person clicked. The path to the current topic is open unless they closed it.
  const [choices, setChoices] = useState<Record<string, boolean>>({})
  const path = pathTo(topics, activeId).map((t) => t.id)
  const open = new Set([...path, ...Object.keys(choices)].filter((id) => choices[id] ?? path.includes(id)))
  const toggle = (id: string) => setChoices({ ...choices, [id]: !open.has(id) })

  return (
    <nav aria-label={strings.wiki.tree} className="text-[0.9375rem]">
      <Branch nodes={buildTree(topics)} open={open} toggle={toggle} />
      {unsorted > 0 && (
        <div className="mt-3 flex pl-8">
          <NavLink to="/wiki/unsorted" className={linkClass}>
            {strings.common.unsorted}
          </NavLink>
        </div>
      )}
    </nav>
  )
}
