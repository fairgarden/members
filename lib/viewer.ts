import { cache } from 'react'
import { findMember, type Member } from '@fairgarden/members/lib/members'
import { currentSession, type Session } from '@fairgarden/members/lib/session'
import type { Site } from '@fairgarden/members/lib/site'
import { siteOf } from '@fairgarden/members/lib/site-request'

export interface Viewer {
  site: Site
  session: Session | undefined
  /** Only for someone signed in who has joined. */
  member: Member | undefined
}

/** Who is looking, by a route's tenant segment: worked out once for the frame and the page in it. */
export const viewerOf = cache(async (segment: string): Promise<Viewer> => {
  const site = await siteOf(segment)
  const session = await currentSession(site)
  return { site, session, member: session && (await findMember(site.tenant, session.sub)) }
})
