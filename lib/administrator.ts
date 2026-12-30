import { redirect } from 'next/navigation'
import { cache } from 'react'
import { inStanding } from '@fairgarden/members/lib/standing'
import { href, withQuery, type Place } from '@fairgarden/members/lib/href'
import { sentToSignIn, type PageProps } from '@fairgarden/members/lib/member-page'
import type { Member } from '@fairgarden/members/lib/members'
import { signInFirst } from '@fairgarden/members/lib/opened'
import { applicationForm, mayAdminister } from '@fairgarden/members/lib/policy'
import { procedureUrl } from '@fairgarden/members/lib/policy-deliveries'
import type { Site } from '@fairgarden/members/lib/site'
import { viewerOf } from '@fairgarden/members/lib/viewer'

/**
 * Whether whoever is looking looks after this service for the organization:
 * its documents say who does, and an officer always may. They can put a
 * change to what it goes by together here. Agreeing to that is not theirs to
 * do here, nor for this service to say. Worked out once for the frame and the
 * page in it.
 */
export const isAdministrator = cache(async (segment: string): Promise<boolean> => {
  const { site, member } = await viewerOf(segment)
  if (!member || !inStanding(member) || !(await mayAdminister(site, member, 'Preview'))) return false
  // Nothing to look after, where nothing is asked and there is nowhere to write it.
  return procedureUrl(site) !== undefined || (await applicationForm(site)) !== undefined
})

export interface Administrator {
  site: Site
  place: Place
  member: Member
}

/** The member one of the application form's pages is for. Any other goes to their own. */
export const administratorOf = async ({ params, searchParams }: PageProps, page: string): Promise<Administrator> => {
  const { tenant, locale } = await params
  const place = { tenant, locale }
  const { site, session, member } = await viewerOf(tenant)
  if (!session) return sentToSignIn(place, withQuery(page, await searchParams))
  if (!member || !(await isAdministrator(tenant))) redirect(href('/', place))
  return { site, place, member }
}

/** The same, of whoever does something on that `page`: asked again, and recorded. */
export const administeringAt = async (place: Place, page: string): Promise<Administrator> => {
  const { site, session, member } = await viewerOf(place.tenant)
  if (!session) return signInFirst(place, page)
  if (!member || !inStanding(member) || !(await mayAdminister(site, member, 'Confirm'))) redirect(href('/', place))
  return { site, place, member }
}
