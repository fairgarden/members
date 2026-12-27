import { redirect } from 'next/navigation'
import { href, type Place } from '@fairgarden/members/lib/href'
import { findMember, type Member } from '@fairgarden/members/lib/members'
import { currentSession } from '@fairgarden/members/lib/session'
import type { Site } from '@fairgarden/members/lib/site'
import { siteOf } from '@fairgarden/members/lib/site-request'

/** Why a form of a member's was not taken: the last two are the browser's to say, as there was no answer. */
export type NotTaken = 'signed-out' | 'someone-else' | 'outdated' | 'not-sent' | 'failed'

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
