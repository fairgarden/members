import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { href, signInHref, type Place } from '@fairgarden/members/lib/href'
import type { Member } from '@fairgarden/members/lib/members'
import type { Site } from '@fairgarden/members/lib/site'
import { inStanding } from '@fairgarden/members/lib/standing'
import { viewerOf } from '@fairgarden/members/lib/viewer'

export interface PageProps {
  params: Promise<{ tenant: string; locale: string; prefs: string; flags: string }>
}

/**
 * The member a page of their own is for. Anyone else is sent on their way to
 * being one: to sign in, and come back here, or to see what joining takes.
 */
export const memberOf = async (
  params: PageProps['params'],
  page: string
): Promise<{ site: Site; place: Place; member: Member }> => {
  const { tenant, locale } = await params
  const place: Place = { tenant, locale }
  const { site, session, member } = await viewerOf(tenant)
  if (!session) redirect(signInHref(place, page))
  if (!member) redirect(href('/', place))
  return { site, place, member }
}

/** The member a page about the others is for: one in good standing. Somebody whose membership is on hold goes to their own page. */
export const memberInStanding: typeof memberOf = async (params, page) => {
  const found = await memberOf(params, page)
  if (!inStanding(found.member)) redirect(href('/', found.place))
  return found
}

/** Whether a form was sent to be here, by a browser without JavaScript: the page is the answer to it. */
export const isAnswer = async (): Promise<boolean> => (await headers()).get('content-type')?.startsWith('multipart/form-data') === true
