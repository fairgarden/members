import { redirect } from 'next/navigation'
import { href, type Place } from '@fairgarden/members/lib/href'
import { STAYS, WHOSE, type Kept } from '@fairgarden/members/lib/kept-form'
import { findMember, type Member } from '@fairgarden/members/lib/members'
import { currentSession, saveWanted } from '@fairgarden/members/lib/session'
import type { Site } from '@fairgarden/members/lib/site'
import { siteOf } from '@fairgarden/members/lib/site-request'

/** Why a form of a member's was not taken: the last two are the browser's to say, as there was no answer. */
export type NotTaken = 'signed-out' | 'someone-else' | 'outdated' | 'not-sent' | 'failed'

/**
 * Somebody did something here once their session was over, so nothing came of
 * it. The first page says so, and as they sign in from there they are back on
 * `page`. `wrote`: with a form that nobody but their browser has now, if that
 * keeps such a thing, a page back from there once they are signed in again.
 */
export const signInFirst = async (place: Place, page: string, { wrote = false } = {}): Promise<never> => {
  await saveWanted(await siteOf(place.tenant), page)
  redirect(href(`/?error=${wrote ? 'signed_out_form' : 'signed_out'}`, place))
}

/**
 * Whoever sent a form that is one member's, by their `id` in its `whose`: it
 * is taken from nobody else. Whether they may is for whoever asks to tell,
 * since it says nothing of that: a membership on hold is theirs too.
 */
export const openedBy = async (place: Place, form: FormData): Promise<{ site: Site; member: Member; refused?: undefined } | { site: Site; member?: undefined; refused: NotTaken }> => {
  const site = await siteOf(place.tenant)
  const session = await currentSession(site)
  if (!session) return { site, refused: 'signed-out' }
  const member = await findMember(site.tenant, session.sub)
  // Nobody who is no member has any.
  if (!member) redirect(href('/', place))
  const whose = String(form.get('whose') ?? '')
  if (!whose) return { site, refused: 'outdated' }
  return member.id === whose ? { site, member } : { site, refused: 'someone-else' }
}

/**
 * Why a form with something to type in it can't be taken, as `KeptForm` says
 * it: whoever wrote it is signed out, or somebody else has signed in since.
 * Asked before anything else, which would send them away from what they wrote.
 * `page` is the one that it is on.
 */
export const unkept = async (place: Place, page: string, form: FormData): Promise<Kept | undefined> => {
  const session = await currentSession(await siteOf(place.tenant))
  if (session && session.sub === form.get(WHOSE)) return undefined
  if (!form.has(STAYS)) return session ? redirect(href('/', place)) : signInFirst(place, page, { wrote: true })
  return { error: session ? 'someone-else' : 'signed-out', at: Date.now() }
}
