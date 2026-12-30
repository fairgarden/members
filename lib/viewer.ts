import { after } from 'next/server'
import { cache } from 'react'
import { findAdvisor, type Advisor } from '@fairgarden/members/lib/advisors'
import { arrive } from '@fairgarden/members/lib/arrival'
import { asToday } from '@fairgarden/members/lib/holds'
import { tellOfJoining } from '@fairgarden/members/lib/joining'
import { findMember, type Member } from '@fairgarden/members/lib/members'
import { isBeingSetUp, organizationOf, setsUp } from '@fairgarden/members/lib/organization'
import { keepPositions } from '@fairgarden/members/lib/positions'
import { knownSession, type Session } from '@fairgarden/members/lib/session'
import type { Site } from '@fairgarden/members/lib/site'
import { siteOf } from '@fairgarden/members/lib/site-request'

export interface Viewer {
  site: Site
  session: Session | undefined
  /** Only for someone signed in who has joined. */
  member: Member | undefined
  /** Only for someone signed in who is not one, and helps the organization from outside. */
  advisor: Advisor | undefined
  /** Set where nobody can join yet: whether they are who sets the organization up, and whether they do it for a group they are not in. */
  settingUp: { theirs: boolean; kind: 'existing' | 'new' | null; advises: boolean } | undefined
}

/** The member somebody signed in is: from now on, where the list of members has a place for them that they have yet to take. */
export const memberHere = async (site: Site, session: Session): Promise<Member | undefined> => {
  const known = await findMember(site.tenant, session.sub)
  return known ? asToday(known) : arrive(site, session)
}

/** Who is looking, by a route's tenant segment: worked out once for the frame and the page in it. */
export const viewerOf = cache(async (segment: string): Promise<Viewer> => {
  const site = await siteOf(segment)
  const { session, member: known } = await knownSession(site)
  const [member, organization] = await Promise.all([known ? asToday(known) : session && arrive(site, session), organizationOf(site.tenant)])
  // Behind the page: nobody waits for it, and of most there is nothing to tell.
  if (session && member?.toldIdAt == null) after(() => tellOfJoining(site, session.sub))
  if (member) after(() => keepPositions(site, member))
  const advisor = session && !member ? await findAdvisor(site.tenant, session.sub) : undefined
  return { site, session, member, advisor, settingUp: isBeingSetUp(organization) ? { theirs: session !== undefined && setsUp(organization, session.sub), kind: organization.kind, advises: organization.advises } : undefined }
})
