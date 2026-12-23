import { useEffect, useSyncExternalStore } from 'react'
import { strings } from '@/strings/en'
import { Button } from './button'

type Toast = { id: number; text: string; action?: { label: string; run: () => void } }

let current: Toast | null = null
let nextId = 1
const listeners = new Set<() => void>()
const set = (toast: Toast | null) => {
  current = toast
  for (const listener of listeners) listener()
}

export const showToast = (text: string, action?: Toast['action']) => set({ id: nextId++, text, action })

/** Runs an action from the interface. If it fails, the person is told instead of being left guessing. */
export async function attempt<T>(work: () => Promise<T>): Promise<T | undefined> {
  try {
    return await work()
  } catch (error) {
    console.warn(error)
    showToast(strings.common.failed)
    return undefined
  }
}

export function ToastRegion() {
  const toast = useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => current,
  )
  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => set(null), toast.action ? 9000 : 4000)
    return () => clearTimeout(timer)
  }, [toast])

  return (
    <div role="status" className="pointer-events-none fixed inset-x-4 bottom-20 z-50 flex justify-center md:bottom-6">
      {toast && (
        <div className="pointer-events-auto flex items-center gap-3 rounded-lg border border-line bg-raised py-2 pr-2 pl-4 text-sm shadow-2xl">
          <span className="min-h-10 content-center pr-2">{toast.text}</span>
          {toast.action && (
            <Button
              variant="quiet"
              className="text-text"
              onClick={() => {
                toast.action?.run()
                set(null)
              }}
            >
              {toast.action.label}
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
