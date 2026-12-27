import { cache } from 'react'
import { isConfirmer } from '@fairgarden/members/lib/confirmer'
import type { Member } from '@fairgarden/members/lib/members'
import { maySeeList, type ListAnswer } from '@fairgarden/members/lib/policy'
import type { Site } from '@fairgarden/members/lib/site'
import { inStanding } from '@fairgarden/members/lib/standing'
import { viewerOf } from '@fairgarden/members/lib/viewer'

/**
 * Whether somebody may see the list of members, and everybody's page in it. It
 * is for members in good standing: the organization's documents can have it
 * be for fewer of them, and for nobody else. Whoever may let people in always
 * sees it, since looking after the membership is theirs to do.
 */
export const listAnswerFor = async (site: Site, member: Pick<Member, 'sub' | 'roles' | 'status'> | undefined, confirms: boolean): Promise<ListAnswer> => {
  if (!member || !inStanding(member)) return { isOpen: false, reasons: [] }
  return confirms ? { isOpen: true } : maySeeList(site, member)
}

/** The same of whoever is looking: worked out once for the frame and the page in it. */
export const listAccess = cache(async (segment: string): Promise<ListAnswer> => {
  const { site, member } = await viewerOf(segment)
  return listAnswerFor(site, member, await isConfirmer(segment))
})
