import { cva, type VariantProps } from 'class-variance-authority'
import type { ComponentProps } from 'react'
import { cn } from './cn'

const styles = cva(
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-md px-4 text-sm font-medium transition-colors disabled:opacity-50',
  {
    variants: {
      variant: {
        primary: 'bg-violet-deep text-white hover:bg-[#7863e0]',
        secondary: 'border border-line bg-raised text-text hover:border-control',
        quiet: 'text-muted hover:bg-raised hover:text-text',
        danger: 'bg-[#a83a32] text-white hover:bg-[#b9443b]',
      },
      size: { normal: '', icon: 'w-10 px-0' },
    },
    defaultVariants: { variant: 'secondary', size: 'normal' },
  },
)

export function Button({ className, variant, size, type = 'button', ...props }: ComponentProps<'button'> & VariantProps<typeof styles>) {
  return <button type={type} className={cn(styles({ variant, size }), className)} {...props} />
}
