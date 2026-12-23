import { useSyncExternalStore } from 'react'

export type SaveState = 'saved' | 'saving' | 'failed'

let state: SaveState = 'saved'
let pending = 0
const listeners = new Set<() => void>()

function set(next: SaveState) {
  state = next
  for (const listener of listeners) listener()
}

export const getSaveState = () => state

/** Every write goes through here, so the status on screen is always the real one. */
export async function trackSave<T>(write: () => Promise<T>): Promise<T> {
  pending++
  set('saving')
  try {
    const result = await write()
    if (--pending === 0) set('saved')
    return result
  } catch (error) {
    pending--
    set('failed')
    throw error
  }
}

export function useSaveState(): SaveState {
  return useSyncExternalStore((listener) => {
    listeners.add(listener)
    return () => listeners.delete(listener)
  }, getSaveState)
}
