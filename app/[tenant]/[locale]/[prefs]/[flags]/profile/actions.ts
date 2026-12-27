'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { href, type Place } from '@fairgarden/members/lib/href'
import { ANSWERS, typedIn, type Answer, type Typed } from '@fairgarden/members/lib/profile'
import { drawnIn, saveProfile, type Drawn } from '@fairgarden/members/lib/saving'
import { currentSession } from '@fairgarden/members/lib/session'
import { siteOf } from '@fairgarden/members/lib/site-request'

/** What became of a profile somebody saved: what went wrong is the form's to say, in the page's language. */
export interface ProfileState {
  /** `outdated` is a form that says nothing of how it was drawn, too. The last two are the browser's to say: there was no answer. */
  error?: 'signed-out' | 'someone-else' | 'too-long' | 'changed' | 'outdated' | 'not-sent' | 'failed'
  /** Which answers it is about. */
  answers?: Answer[]
  /** What they wrote, given back where it was not kept: without JavaScript the page is drawn again, and has nothing else to draw it from. */
  typed?: Partial<Typed>
  /** Whose form it is, by the member's `id`: it stays theirs, whoever has signed in by the time it comes back. */
  whose?: string
  /** What to send it with the next time, for `saveProfile`. */
  drawn?: Drawn
  /** What was changed elsewhere since the form was drawn: how it is now. Of a form that was saved, only what they did not touch. */
  now?: { typed: Partial<Typed>; drawn: Drawn }
  /** When, which tells one answer from the next. */
  at?: number
}

/**
 * Keep what a member tells the others about themselves. Whose it is comes from
 * the session, and the form has to be theirs. The action this took the place
 * of had other arguments: a page open since then asks for what is not there,
 * rather than have this misread it.
 */
export async function keepProfile(place: Place, _before: ProfileState, form: FormData): Promise<ProfileState> {
  const site = await siteOf(place.tenant)
  const session = await currentSession(site)
  const [typed, whose, drawn] = [typedIn(form), String(form.get('whose') ?? '').slice(0, 64), drawnIn(form.get('drawn'))]
  const sent = { typed, whose, drawn, at: Date.now() }
  if (!session) return { error: 'signed-out', ...sent }
  // An answer that nothing says the drawing of could be one they changed, or one from long ago.
  if (!whose || !drawn || ANSWERS.some((answer) => typed[answer] && drawn[answer] === undefined)) return { error: 'outdated', ...sent }
  const saving = await saveProfile(site.tenant, session.sub, { whose, typed, drawn, locale: place.locale ?? 'en' })
  // Nobody who is no member has one.
  if (!saving) redirect(href('/', place))
  if ('refused' in saving) return { ...sent, error: saving.refused, answers: saving.answers, drawn: saving.drawn, now: saving.now }
  // The frame says what they go by too.
  revalidatePath(href('/', place), 'layout')
  return { drawn: saving.drawn, now: saving.now, at: sent.at }
}
