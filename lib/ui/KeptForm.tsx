'use client'

import type { ReactNode } from 'react'
import { WHOSE, type Kept } from '@fairgarden/members/lib/kept-form'
import { Stack } from './Page'
import { Refused } from './Refused'
import { useScripted } from './scripted'
import { useSending } from './sending'

/**
 * A form with something to type in it that leads on to another page. Where it
 * does not, since the session of whoever wrote it is over, or it never got
 * there, they are still on it, with all of it as it was: see
 * `lib/kept-form.ts`. Without JavaScript only their browser can have it: not
 * every one does, of a page that is not to be stored, and none before they are
 * signed in again, since it asks for that page anew. So they are told to sign
 * in first, and that it may be there (`signInFirst`). It keeps nothing of a box
 * with `autoComplete="off"`, so none in here has that by itself.
 */
export function KeptForm({
  action,
  whose,
  ofOthers = false,
  signIn,
  again,
  children,
}: {
  action: (state: Kept, form: FormData) => Promise<Kept>
  /** The account it was drawn for: it is taken from no other. */
  whose: string
  /**
   * That what is typed is about somebody else, as their name and address. Else
   * a browser has it from then on, to offer on any site to whoever is next at
   * it. With that goes what it would have a page back, so nobody loses
   * what they write of themselves by it; nor does anybody without JavaScript.
   */
  ofOthers?: boolean
  /** Where to sign in again, and where this page is. */
  signIn: string
  again: string
  children: ReactNode
}) {
  const { state, submit, onSubmit, pending } = useSending<Kept>(action)
  const scripted = useScripted()
  return (
    <form autoComplete={ofOthers && scripted ? 'off' : undefined} action={submit} onSubmit={onSubmit} aria-busy={pending || undefined}>
      <input type="hidden" name={WHOSE} value={whose} autoComplete="off" />
      <Stack>
        {children}
        {state.error ? <Refused key={state.at} error={state.error} signIn={signIn} again={again} /> : null}
      </Stack>
    </form>
  )
}
