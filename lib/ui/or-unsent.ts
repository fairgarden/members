'use client'

import { unstable_isUnrecognizedActionError, unstable_rethrow } from 'next/navigation'

/**
 * An action whose form never got to the server, or its answer never back, has
 * an answer here instead: thrown, it would take the page with it, and every
 * word on it. `outdated` is a page that was open as the site was updated: it
 * asks for what the site does not have any more, and trying again never helps.
 * `failed` is a server that answered, and not with what it was asked for:
 * nothing is wrong with their connection.
 *
 * Only once the page's JavaScript is there, which `useScripted` says: until
 * then the browser posts the form by itself, and that takes the action as the
 * server sent it.
 */
export const orUnsent =
  <State>(action: (state: State, form: FormData) => Promise<State>, unsent: (why: 'not-sent' | 'failed' | 'outdated', at: number) => State) =>
  async (state: State, form: FormData): Promise<State> => {
    try {
      return await action(state, form)
    } catch (error) {
      // It was taken, and they are on their way to another page; or there is no such page.
      unstable_rethrow(error)
      return unsent(unstable_isUnrecognizedActionError(error) ? 'outdated' : error instanceof TypeError ? 'not-sent' : 'failed', Date.now())
    }
  }
