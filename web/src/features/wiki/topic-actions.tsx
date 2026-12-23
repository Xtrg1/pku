import { ArrowDown, ArrowUp, CornerDownRight, FolderInput, Pencil, Star, StarOff, Trash2 } from 'lucide-react'
import { type SubmitEvent, useState } from 'react'
import { useNavigate } from 'react-router'
import { topics as topicsRepo } from '@/data/repos/topics'
import { trash } from '@/data/repos/trash'
import type { Topic } from '@/data/schemas/topic'
import { strings } from '@/strings/en'
import { Button } from '@/ui/button'
import { Dialog } from '@/ui/dialog'
import { fieldClass } from '@/ui/field'
import { ActionMenu } from '@/ui/menu'
import { NameDialog } from '@/ui/name-dialog'
import { attempt, showToast } from '@/ui/toast'
import { TopicOptions } from './topic-options'

const t = strings.wiki

function MoveDialog({ topic, topics, onClose }: { topic: Topic; topics: Topic[]; onClose: () => void }) {
  const [target, setTarget] = useState(topic.parentId ?? '')

  function submit(event: SubmitEvent) {
    event.preventDefault()
    void attempt(() => topicsRepo.move(topic.id, target || null))
    onClose()
  }

  return (
    <Dialog open title={t.moveTitle(topic.title)} onClose={onClose}>
      <form onSubmit={submit} className="grid gap-5 p-1">
        <label className="grid gap-1.5 text-sm text-muted">
          {strings.article.topic}
          <select value={target} onChange={(e) => setTarget(e.target.value)} className={fieldClass}>
            <option value="">{t.topLevel}</option>
            <TopicOptions topics={topics} without={topic.id} />
          </select>
        </label>
        <div className="flex justify-end gap-3">
          <Button onClick={onClose}>{strings.common.cancel}</Button>
          <Button type="submit" variant="primary">
            {t.moveAction}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}

export function TopicActions({ topic, topics }: { topic: Topic; topics: Topic[] }) {
  const [dialog, setDialog] = useState<'rename' | 'subtopic' | 'move' | null>(null)
  const navigate = useNavigate()
  const siblings = topics.filter((s) => s.parentId === topic.parentId)
  const position = siblings.findIndex((s) => s.id === topic.id)
  const close = () => setDialog(null)

  async function remove() {
    await attempt(async () => {
      await trash.trashTopic(topic.id)
      void navigate(topic.parentId ? `/wiki/${topic.parentId}` : '/wiki')
      showToast(t.trashed(topic.title), {
        label: strings.common.undo,
        run: () => void attempt(() => trash.restore({ kind: 'topic', id: topic.id })),
      })
    })
  }

  return (
    <>
      <ActionMenu
        label={t.actions(topic.title)}
        actions={[
          { label: t.newSubtopic, icon: CornerDownRight, onSelect: () => setDialog('subtopic') },
          { label: strings.common.rename, icon: Pencil, onSelect: () => setDialog('rename') },
          {
            label: topic.favorite ? t.removeFavorite : t.addFavorite,
            icon: topic.favorite ? StarOff : Star,
            onSelect: () => void attempt(() => topicsRepo.setFavorite(topic.id, !topic.favorite)),
          },
          { label: t.moveUp, icon: ArrowUp, disabled: position <= 0, onSelect: () => void attempt(() => topicsRepo.shift(topic.id, -1)) },
          {
            label: t.moveDown, icon: ArrowDown, disabled: position === siblings.length - 1,
            onSelect: () => void attempt(() => topicsRepo.shift(topic.id, 1)),
          },
          { label: t.move, icon: FolderInput, onSelect: () => setDialog('move') },
          { label: strings.article.delete, icon: Trash2, danger: true, onSelect: () => void remove() },
        ]}
      />
      {dialog === 'rename' && (
        <NameDialog
          title={strings.common.rename} action={strings.common.save} initial={topic.title} maxLength={200} onClose={close}
          onSubmit={(name) => void attempt(() => topicsRepo.rename(topic.id, name))}
        />
      )}
      {dialog === 'subtopic' && (
        <NameDialog
          title={t.newSubtopic} action={t.create} maxLength={200} onClose={close}
          onSubmit={(name) => void attempt(() => topicsRepo.create(name, topic.id))}
        />
      )}
      {dialog === 'move' && <MoveDialog topic={topic} topics={topics} onClose={close} />}
    </>
  )
}
