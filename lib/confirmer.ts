import { redirect } from 'next/navigation'
import { cache } from 'react'
import { href } from '@fairgarden/members/lib/href'
import { memberOf, type PageProps } from '@fairgarden/members/lib/member-page'
import type { Member } from '@fairgarden/members/lib/members'
import { mayConfirm } from '@fairgarden/members/lib/policy'
import { viewerOf } from '@fairgarden/members/lib/viewer'

/** Nobody confirms anything for the organization while their own membership is on hold. */
export const inStanding = ({ status }: Pick<Member, 'status'>) => status === 'active' || status === 'probationary'

/** Whether whoever is looking may say what applicants have done: worked out once for the frame and the page in it. */
export const isConfirmer = cache(async (segment: string): Promise<boolean> => {
  const { site, member } = await viewerOf(segment)
  return member !== undefined && inStanding(member) && (await mayConfirm(site, member, 'Preview'))
})

/** The member one of the applicants' pages is for. Any other goes to their own. */
export const confirmerOf = async (params: PageProps['params'], page: string) => {
  const found = await memberOf(params, page)
  if (!(await isConfirmer((await params).tenant))) redirect(href('/', found.place))
  return found
}
