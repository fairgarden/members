'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { committeesFor, leave, mayJoin } from '@fairgarden/members/lib/committee-list'
import { askToJoin, declineAsk, step, takeBackAsk } from '@fairgarden/members/lib/committees'
import { memberById } from '@fairgarden/members/lib/hours'
import { href, type Place } from '@fairgarden/members/lib/href'
import { signInFirst } from '@fairgarden/members/lib/opened'
import { mayConfirm } from '@fairgarden/members/lib/policy'
import { currentSession } from '@fairgarden/members/lib/session'
import { siteOf } from '@fairgarden/members/lib/site-request'
import { inStanding } from '@fairgarden/members/lib/standing'
import { placeOf } from '@fairgarden/members/lib/ui/places'
import { memberHere } from '@fairgarden/members/lib/viewer'

/** What somebody does about a committee: for themselves, or as whoever answers those who ask to be on it. */
export type CommitteeStep = 'join' | 'ask' | 'take-back' | 'leave' | 'let-in' | 'not-now'

/**
 * Be on a committee, or ask to be, or leave it; or answer somebody who asks.
 * `whose` is the member the page was made for: with somebody else signed in
 * since, nothing is done in their name. What the page offered is looked at
 * again: by now the documents can say otherwise, or somebody else heads it.
 */
export async function committee(place: Place, { is, whose, committee: id, other }: { is: CommitteeStep; whose: string; committee: string; other?: string }): Promise<void> {
  const site = await siteOf(place.tenant)
  const session = await currentSession(site)
  if (!session) return signInFirst(place, '/committees')
  const member = await memberHere(site, session)
  if (!member || !inStanding(member) || member.id !== whose) redirect(href('/', place))
  const { tenant } = site
  const { sub } = member
  const confirms = await mayConfirm(site, member, 'Preview')
  const one = (await committeesFor(site, { sub, confirms, seesList: false }, place.locale ?? 'en')).find((committee) => committee.id === id)
  if (!one) redirect(href('/committees', place))

  const { joining, yours, asks } = one
  if (is === 'join' && joining === 'open' && !yours) {
    if ((await mayJoin(site, member, 'Confirm')).isAllowed) await step(tenant, one, sub, true, { how: 'self', by: sub })
  } else if (is === 'ask' && joining === 'head' && !yours) {
    if ((await mayJoin(site, member, 'Confirm')).isAllowed) await askToJoin(tenant, one, sub)
  } else if (is === 'take-back') await takeBackAsk(tenant, one, sub)
  else if (is === 'leave' && yours && !yours.isByPosition) {
    // The question's own page says why not.
    if ((await leave(site, member, one)) === 'last') redirect(href(`/committees/${encodeURIComponent(id)}/leave`, place))
  } else if ((is === 'let-in' || is === 'not-now') && asks.some((asking) => asking.id === other)) {
    const them = await memberById(tenant, String(other))
    if (them && is === 'not-now') await declineAsk(tenant, one, them.sub)
    else if (them && (await mayJoin(site, them, 'Confirm')).isAllowed) await step(tenant, one, them.sub, true, { how: 'asked', by: sub })
  }
  revalidatePath(href('/', place), 'layout')
  redirect(href(`/committees#${placeOf(id)}`, place))
}
