import { Check, CircleAlert, LoaderCircle, Wifi, WifiOff } from 'lucide-react'
import { useSyncExternalStore } from 'react'
import { useSaveState } from '@/data/save-status'
import { strings } from '@/strings/en'
import { cn } from '@/ui/cn'

function subscribe(listener: () => void) {
  addEventListener('online', listener)
  addEventListener('offline', listener)
  return () => {
    removeEventListener('online', listener)
    removeEventListener('offline', listener)
  }
}

const saveIcons = { saved: Check, saving: LoaderCircle, failed: CircleAlert }

/** `compact` keeps the words for screen readers and shows icons only. */
export function DeviceStatus({ compact = false }: { compact?: boolean }) {
  const online = useSyncExternalStore(subscribe, () => navigator.onLine)
  const save = useSaveState()
  const SaveIcon = saveIcons[save]
  const NetIcon = online ? Wifi : WifiOff
  const text = compact ? 'sr-only' : ''

  return (
    <div role="status" className={cn('text-sm text-muted', compact ? 'flex gap-4' : 'grid gap-2')}>
      <span className={cn('flex items-start gap-2', save === 'failed' && 'text-danger')}>
        <SaveIcon aria-hidden className="mt-0.5 size-4 shrink-0" />
        <span className={text}>{strings.status[save]}</span>
      </span>
      <span className={cn('flex items-start gap-2', !online && 'text-text')}>
        <NetIcon aria-hidden className="mt-0.5 size-4 shrink-0" />
        <span className={text}>{online ? strings.status.online : strings.status.offline}</span>
      </span>
    </div>
  )
}
