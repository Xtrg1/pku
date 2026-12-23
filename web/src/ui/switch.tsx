import { Switch as Radix } from 'radix-ui'
import type { ComponentProps } from 'react'

export function Switch(props: ComponentProps<typeof Radix.Root>) {
  return (
    <Radix.Root
      {...props}
      className="relative h-6 w-11 shrink-0 rounded-full border border-control bg-raised transition-colors data-[state=checked]:border-violet data-[state=checked]:bg-violet-deep"
    >
      <Radix.Thumb className="block size-4 translate-x-[3px] rounded-full bg-text transition-transform data-[state=checked]:translate-x-[23px]" />
    </Radix.Root>
  )
}
