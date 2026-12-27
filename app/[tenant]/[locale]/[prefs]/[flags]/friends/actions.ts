'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { befriend, declineFriend, endFriendship } from '@fairgarden/members/lib/friends'
import { memberById } from '@fairgarden/members/lib/hours'
import { href, type Place } from '@fairgarden/members/lib/href'
import { listAnswerFor } from '@fairgarden/members/lib/list-access'
import { signInFirst } from '@fairgarden/members/lib/opened'
import { mayConfirm } from '@fairgarden/members/lib/policy'
import { currentSession } from '@fairgarden/members/lib/session'
import { siteOf } from '@fairgarden/members/lib/site-request'
import { inStanding } from '@fairgarden/members/lib/standing'
import { pageOf } from '@fairgarden/members/lib/username'
import { memberHere } from '@fairgarden/members/lib/viewer'

/** What is done about being friends with another member. */
export type FriendStep = 'add' | 'decline' | 'end'

/**
 * Ask another member, or answer them, or end it, and go back to the page it
 * was done from. `whose` is the member the page was made for: with somebody
 * else signed in since, nothing is done in their name.
 */
export async function friend(place: Place, { step, whose, other, from }: { step: FriendStep; whose: string; other: string; from: 'page' | 'friends' }): Promise<void> {
  const site = await siteOf(place.tenant)
  const session = await currentSession(site)
  if (!session) return signInFirst(place, from === 'page' ? `/list/${encodeURIComponent(other)}` : '/friends')
  const [member, them] = await Promise.all([memberHere(site, session), memberById(site.tenant, String(other))])
  if (!member || !inStanding(member) || member.id !== whose) redirect(href('/', place))
  // Whom they see in the list, and nobody else.
  const { isOpen } = await listAnswerFor(site, member, await mayConfirm(site, member, 'Preview'))
  if (!isOpen || !them || them.sub === member.sub) redirect(href('/friends', place))
  if (step === 'end') await endFriendship(site.tenant, member.sub, them.sub)
  else if (step === 'decline') await declineFriend(site.tenant, member.sub, them.sub)
  else if (step === 'add' && inStanding(them)) await befriend(site.tenant, member.sub, them.sub)
  revalidatePath(href('/', place), 'layout')
  redirect(href(from === 'page' ? pageOf(them) : '/friends', place))
}
