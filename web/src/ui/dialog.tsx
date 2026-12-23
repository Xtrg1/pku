import { X } from 'lucide-react'
import { Dialog as Radix } from 'radix-ui'
import type { ReactNode } from 'react'
import { strings } from '@/strings/en'
import { Button } from './button'
import { cn } from './cn'

type Props = {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  wide?: boolean
  children: ReactNode
}

export function Dialog({ open, onClose, title, description, wide, children }: Props) {
  return (
    <Radix.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Radix.Portal>
        <Radix.Overlay className="fixed inset-0 z-40 bg-black/65" />
        <Radix.Content
          {...(description ? {} : { 'aria-describedby': undefined })}
          className={cn(
            'fixed top-1/2 left-1/2 z-40 flex max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] -translate-1/2 flex-col rounded-xl border border-line bg-graphite p-5 shadow-2xl md:p-6',
            wide ? 'max-w-5xl' : 'max-w-lg',
          )}
        >
          <div className="flex items-start justify-between gap-4">
            <Radix.Title className="font-serif text-xl leading-snug break-words">{title}</Radix.Title>
            <Radix.Close asChild>
              <Button variant="quiet" size="icon" aria-label={strings.common.close} className="-mt-1.5 -mr-1.5 shrink-0">
                <X aria-hidden className="size-4" />
              </Button>
            </Radix.Close>
          </div>
          {description && <Radix.Description className="mt-2 text-muted">{description}</Radix.Description>}
          <div className="mt-5 min-h-0 overflow-y-auto">{children}</div>
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  )
}

export function ConfirmDialog(props: Omit<Props, 'children'> & { action: string; onConfirm: () => void }) {
  const { action, onConfirm, ...dialog } = props
  return (
    <Dialog {...dialog}>
      <div className="flex justify-end gap-3 p-1">
        <Button onClick={dialog.onClose}>{strings.common.cancel}</Button>
        <Button
          variant="danger"
          onClick={() => {
            onConfirm()
            dialog.onClose()
          }}
        >
          {action}
        </Button>
      </div>
    </Dialog>
  )
}
