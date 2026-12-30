import { redirect } from 'next/navigation'
import { cache } from 'react'
import { inStanding } from '@fairgarden/members/lib/standing'
import { href, type Place } from '@fairgarden/members/lib/href'
import { sentToSignIn } from '@fairgarden/members/lib/member-page'
import { rolesHeldIn } from '@fairgarden/members/lib/members'
import { signInFirst } from '@fairgarden/members/lib/opened'
import { organizationOf } from '@fairgarden/members/lib/organization'
import { mayConfirm } from '@fairgarden/members/lib/policy'
import type { Session } from '@fairgarden/members/lib/session'
import type { Site } from '@fairgarden/members/lib/site'
import { viewerOf, type Viewer } from '@fairgarden/members/lib/viewer'

export interface Keeper {
  site: Site
  session: Session
  /** Set until its members are invited. */
  settingUp: Viewer['settingUp']
  /** Set where they are its advisor, and nobody else can keep the list yet. */
  advisor: Viewer['advisor']
}

/**
 * Whether whoever set the organization up as its advisor goes on keeping the
 * list: only until somebody who may let people in has signed in. Before that
 * nobody else could correct an address, and a wrong one keeps them all out.
 */
export const isKeptByAdvisor = cache(async (segment: string): Promise<boolean> => {
  const { site, session, advisor } = await viewerOf(segment)
  if (!session || !advisor) return false
  const organization = await organizationOf(site.tenant)
  if (!organization?.advises || organization.organizer !== session.sub) return false
  const held = await rolesHeldIn(site.tenant)
  return !(await Promise.all(held.map((roles) => mayConfirm(site, { sub: 'listed', roles }, 'Preview')))).includes(true)
})

/**
 * Whoever may change the list of members: who sets the organization up, and
 * once that is done, whoever its documents have let people in. Anybody else
 * goes to their own page. `page` is the one they look at, or do something on.
 */
export const keeperAt = async (place: Place, purpose: 'Preview' | 'Confirm', page = '/roll'): Promise<Keeper> => {
  const { site, session, member, advisor, settingUp } = await viewerOf(place.tenant)
  if (!session) return purpose === 'Preview' ? sentToSignIn(place, page) : signInFirst(place, page)
  const theirs = settingUp ? settingUp.theirs : member ? inStanding(member) && (await mayConfirm(site, member, purpose)) : await isKeptByAdvisor(place.tenant)
  if (!theirs) redirect(href('/', place))
  return { site, session, settingUp, advisor }
}
