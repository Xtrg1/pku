import { type SubmitEvent, useState } from 'react'
import { strings } from '@/strings/en'
import { Button } from './button'
import { Dialog } from './dialog'
import { fieldClass } from './field'

type Props = { title: string; action: string; initial?: string; maxLength: number; onClose: () => void; onSubmit: (name: string) => void }

/** Asks for one name. Mount it when it should open. */
export function NameDialog({ title, action, initial = '', maxLength, onClose, onSubmit }: Props) {
  const [name, setName] = useState(initial)

  function submit(event: SubmitEvent) {
    event.preventDefault()
    if (!name.trim()) return
    onSubmit(name.trim())
    onClose()
  }

  return (
    <Dialog open title={title} onClose={onClose}>
      <form onSubmit={submit} className="grid gap-5 p-1">
        <label className="grid gap-1.5 text-sm text-muted">
          {strings.wiki.name}
          <input
            value={name}
            maxLength={maxLength}
            onChange={(e) => setName(e.target.value)}
            onFocus={(e) => e.target.select()}
            className={fieldClass}
          />
        </label>
        <div className="flex justify-end gap-3">
          <Button onClick={onClose}>{strings.common.cancel}</Button>
          <Button type="submit" variant="primary" disabled={!name.trim()}>
            {action}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
