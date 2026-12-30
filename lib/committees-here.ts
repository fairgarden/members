import { cache } from 'react'
import { committeesHere } from '@fairgarden/members/lib/committees'
import { ifFound } from '@fairgarden/members/lib/if-found'
import { inStanding } from '@fairgarden/members/lib/standing'
import { viewerOf } from '@fairgarden/members/lib/viewer'

/** Whether there are committees for whoever is looking to see: for members in good standing. The page about them is in the sidebar only then. */
export const areCommittees = cache(async (segment: string): Promise<boolean> => {
  const { site, member } = await viewerOf(segment)
  if (!member || !inStanding(member)) return false
  return ((await ifFound('which committees there are', committeesHere(site))) ?? []).length > 0
})
