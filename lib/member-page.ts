import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { href, signInHref, withQuery, type Place, type Query } from '@fairgarden/members/lib/href'
import type { Member } from '@fairgarden/members/lib/members'
import type { Site } from '@fairgarden/members/lib/site'
import { inStanding } from '@fairgarden/members/lib/standing'
import { viewerOf } from '@fairgarden/members/lib/viewer'

/** What Next hands a page: its address, with `More` of it where that names something, and what it was asked for with. */
export interface PageProps<More = unknown> {
  params: Promise<{ tenant: string; locale: string; prefs: string; flags: string } & More>
  searchParams: Promise<Query>
}

/**
 * The member a page of their own is for. Anyone else is sent on their way to
 * being one: to sign in, and come back to this very page, with what they asked
 * it for; or to see what joining takes.
 */
export const memberOf = async ({ params, searchParams }: PageProps, page: string): Promise<{ site: Site; place: Place; member: Member }> => {
  const { tenant, locale } = await params
  const place: Place = { tenant, locale }
  const { site, session, member } = await viewerOf(tenant)
  if (!session) return sentToSignIn(place, withQuery(page, await searchParams))
  if (!member) redirect(href('/', place))
  return { site, place, member }
}

/**
 * To sign in for a page, which only somebody who opens one is sent to. In
 * answer to a form that a browser without JavaScript sent once the session was
 * over, the first page says so: they would come back signed in, and never know
 * that nothing came of it.
 */
export const sentToSignIn = async (place: Place, page: string): Promise<never> => redirect((await isAnswer()) ? href('/?error=signed_out', place) : signInHref(place, page))

/** The member a page about the others is for: one in good standing. Somebody whose membership is on hold goes to their own page. */
export const memberInStanding: typeof memberOf = async (props, page) => {
  const found = await memberOf(props, page)
  if (!inStanding(found.member)) redirect(href('/', found.place))
  return found
}

/** Whether a form was sent to be here, by a browser without JavaScript: the page is the answer to it. */
export const isAnswer = async (): Promise<boolean> => (await headers()).get('content-type')?.startsWith('multipart/form-data') === true
