'use client'

import { useSyncExternalStore } from 'react'

/**
 * Whether the browser would put this site among the device's apps. It says so
 * once, when it has made up its mind, on whichever page somebody is then: so
 * the frame loads this, and it is kept for the first page to offer. Not every
 * browser says anything, and nothing here waits for it.
 */

/** Not in TypeScript's own: no standard has it yet. */
interface Offer extends Event {
  prompt: () => Promise<{ outcome: 'accepted' | 'dismissed' }>
}

type State = 'silent' | 'offered' | 'done'

let offer: Offer | undefined
let state: State = 'silent'
const told = new Set<() => void>()

const become = (next: State, from?: Offer) => {
  offer = from
  state = next
  for (const tell of told) tell()
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    // The page offers it, in its own place: the browser is not to put a bar over it.
    event.preventDefault()
    become('offered', event as Offer)
  })
  window.addEventListener('appinstalled', () => become('done'))
}

const subscribe = (tell: () => void) => {
  told.add(tell)
  return () => void told.delete(tell)
}

export const useInstalling = (): State => useSyncExternalStore(subscribe, () => state, () => 'silent')

/** Have the browser ask them. It can be asked once: whatever they say, it offers again by itself or not at all. */
export const install = async (): Promise<void> => {
  const asked = offer
  if (!asked) return
  offer = undefined
  const { outcome } = await asked.prompt()
  if (state === 'offered') become(outcome === 'accepted' ? 'done' : 'silent')
}
