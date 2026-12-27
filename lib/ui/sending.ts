'use client'

import { startTransition, useActionState, useState, type FormEvent } from 'react'
import { STAYS } from '@fairgarden/members/lib/kept-form'
import { orUnsent } from './or-unsent'
import { useScripted } from './scripted'

/** What every answer to a form has: why it was not taken, if it was not, and when, which tells one from the next. */
export interface Answered {
  error?: string
  at?: number
}

/**
 * A form that an action on the server answers, which stays as it was typed
 * whatever comes of it: refused, or never got there. Without JavaScript the
 * page comes back with the answer, which is then `came`: its form has to be in
 * the same place on the page, since React finds by that whose answer it is.
 */
export function useSending<State extends Answered>(
  action: (state: State, form: FormData) => Promise<State>,
  {
    prepare = () => {},
    back = () => ({}),
  }: {
    /** What is added as it is sent, that only a browser knows. */
    prepare?: (form: FormData) => void
    /** What an answer from here has beside why there was none, as the server's would: which of several forms it was, say. */
    back?: (form: FormData) => Partial<State>
  } = {}
) {
  const scripted = useScripted()
  const send = async (before: State, form: FormData): Promise<State> => orUnsent(action, (error, at) => ({ ...back(form), error, at }) as State)(before, form)
  const [state, submit, pending] = useActionState<State, FormData>(scripted ? (send as typeof action) : action, {} as Awaited<State>)
  const [came] = useState(state)
  // React empties a form once its action is over, whatever came of it. This sends it without that.
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (pending) return
    const form = new FormData(event.currentTarget, (event.nativeEvent as SubmitEvent).submitter)
    form.set(STAYS, '')
    prepare(form)
    startTransition(() => submit(form))
  }
  return { state, came, isFirst: state === came, submit, onSubmit, pending }
}
