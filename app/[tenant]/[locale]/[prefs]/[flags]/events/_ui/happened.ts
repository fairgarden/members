import { cache } from 'react'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { dayKept, happened, LATELY, latelyFor, type Happening } from '@fairgarden/members/lib/home'
import { dayNow } from '@fairgarden/members/lib/hours-written'
import type { Place } from '@fairgarden/members/lib/href'
import { ifFound } from '@fairgarden/members/lib/if-found'
import { listAccess } from '@fairgarden/members/lib/list-access'
import { adoptedLast } from '@fairgarden/members/lib/policy-deliveries'
import { procedureUrl, type Site } from '@fairgarden/members/lib/site'
import { brandOf } from '@fairgarden/members/lib/site-brand'
import { inStanding } from '@fairgarden/members/lib/standing'
import { viewerOf } from '@fairgarden/members/lib/viewer'

/**
 * What another of the site's services had to say, of late: today that the
 * organization's rules changed, which is known here from what was delivered.
 * Only that they did, and when: what of them is in procedure.
 */
export const fromElsewhere = async (site: Site, place: Place): Promise<Happening[]> => {
  const adoptedAt = await adoptedLast(site.tenant)
  const day = adoptedAt && dayKept(dayNow(adoptedAt.getTime()))
  if (!day) return []
  const url = procedureUrl(site)
  return [{ is: 'rules-changed', day, from: url ? { name: await Locale.AppProcedure.text(), url, logo: (await brandOf(site, place, 'procedure'))?.logo ?? null } : null }]
}

const lookUp = async (segment: string, locale: string): Promise<Happening[]> => {
  const { site, member } = await viewerOf(segment)
  if (!member || !inStanding(member)) return []
  const { isOpen: seesList } = await listAccess(segment)
  const [done, elsewhere] = await Promise.all([latelyFor(site.tenant, { sub: member.sub, seesList }), fromElsewhere(site, { tenant: segment, locale })])
  return happened(done, elsewhere, LATELY)
}

/** What happened of late, for the first page of the member who is looking, and as many lines for what stands in for it: worked out once for both. Nothing for anybody else, nor while their membership is on hold. Undefined where it can't be looked up. */
export const happenedLately = cache((segment: string, locale: string): Promise<Happening[] | undefined> => ifFound('what was done lately', lookUp(segment, locale)))
