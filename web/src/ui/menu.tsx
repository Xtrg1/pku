import { Ellipsis, type LucideIcon } from 'lucide-react'
import { DropdownMenu as Radix } from 'radix-ui'
import { cn } from './cn'
import { Button } from './button'

export type MenuAction = { label: string; icon: LucideIcon; onSelect: () => void; disabled?: boolean; danger?: boolean }

export function ActionMenu({ label, actions }: { label: string; actions: MenuAction[] }) {
  return (
    <Radix.Root>
      <Radix.Trigger asChild>
        <Button variant="quiet" size="icon" aria-label={label}>
          <Ellipsis aria-hidden className="size-5" />
        </Button>
      </Radix.Trigger>
      <Radix.Portal>
        <Radix.Content
          align="end"
          sideOffset={4}
          collisionPadding={12}
          className="z-30 min-w-56 rounded-lg border border-line bg-raised p-1.5 shadow-2xl"
        >
          {actions.map(({ label: text, icon: Icon, onSelect, disabled, danger }) => (
            <Radix.Item
              key={text}
              disabled={disabled}
              onSelect={onSelect}
              className={cn(
                'flex min-h-10 cursor-pointer items-center gap-3 rounded px-3 text-sm outline-none data-[disabled]:cursor-default data-[disabled]:opacity-40 data-[highlighted]:bg-line',
                danger && 'text-danger',
              )}
            >
              <Icon aria-hidden className="size-4" />
              {text}
            </Radix.Item>
          ))}
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  )
}
