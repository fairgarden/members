import { redirect } from 'next/navigation'
import { cache } from 'react'
import { href } from '@fairgarden/members/lib/href'
import { memberOf, type PageProps } from '@fairgarden/members/lib/member-page'
import { duesSaid, mayKeepDues } from '@fairgarden/members/lib/policy'
import { inStanding } from '@fairgarden/members/lib/standing'
import { viewerOf } from '@fairgarden/members/lib/viewer'

/** What the documents say of dues, to the member who is looking: worked out once for the frame and the page in it. Nothing for anybody else. */
export const duesHere = cache(async (segment: string) => {
  const { site, member } = await viewerOf(segment)
  return member ? duesSaid(site, member.joinedAt) : undefined
})

/** Whether whoever is looking keeps the record of dues, which nobody does while their own membership is on hold, nor where there are none. */
export const isKeeper = cache(async (segment: string): Promise<boolean> => {
  const { site, member } = await viewerOf(segment)
  return member !== undefined && inStanding(member) && (await duesHere(segment)) !== undefined && (await mayKeepDues(site, member, 'Preview'))
})

/** The member a page about their own dues is for. Where the documents speak of none, there is no such page. */
export const owingOf = async (params: PageProps['params'], page: string) => {
  const found = await memberOf(params, page)
  const said = await duesHere((await params).tenant)
  if (!said) redirect(href('/', found.place))
  return { ...found, said }
}

/** The member a page about everybody's dues is for. Any other goes to their own. */
export const keeperOf = async (params: PageProps['params'], page: string) => {
  const found = await owingOf(params, page)
  if (!(await isKeeper((await params).tenant))) redirect(href('/dues', found.place))
  return found
}
