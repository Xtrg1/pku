import { useRegisterSW } from 'virtual:pwa-register/react'
import { strings } from '@/strings/en'
import { Button } from '@/ui/button'

export function UpdatePrompt() {
  const {
    needRefresh: [ready, setReady],
    updateServiceWorker,
  } = useRegisterSW()

  if (!ready) return null
  return (
    <div
      role="alert"
      className="fixed inset-x-4 bottom-20 z-20 flex flex-wrap items-center gap-3 rounded-lg border border-line bg-raised p-4 shadow-2xl md:left-auto md:right-6 md:bottom-6"
    >
      <p className="mr-2 text-sm">{strings.update.ready}</p>
      <Button variant="primary" onClick={() => void updateServiceWorker(true)}>
        {strings.update.reload}
      </Button>
      <Button onClick={() => setReady(false)}>{strings.update.later}</Button>
    </div>
  )
}
