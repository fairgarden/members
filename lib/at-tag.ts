import { cache } from 'react'
import { isConfirmer } from '@fairgarden/members/lib/confirmer'
import { friendshipOf, type Friendship } from '@fairgarden/members/lib/friends'
import { listAccess } from '@fairgarden/members/lib/list-access'
import { personFor, type Looking, type Person } from '@fairgarden/members/lib/listing'
import { meetingWith, nameToAnybody, type Meeting } from '@fairgarden/members/lib/meetings'
import { inStanding } from '@fairgarden/members/lib/standing'
import { whoGoesBy } from '@fairgarden/members/lib/usernames'
import { viewerOf, type Viewer } from '@fairgarden/members/lib/viewer'

/**
 * What the address on a member's name tag shows, by who looks. Decided here,
 * and nothing else of anybody leaves: a page is given what is in this.
 */
export type AtTag =
  /** Nobody goes by it, or nobody that whoever is looking may know of: one and the same. */
  | { as: 'nobody' }
  /** Their own, while their membership is on hold: their first page says so. */
  | { as: 'on-hold' }
  /** A member, for another who sees the list, and for themselves. */
  | { as: 'member'; person: Person; username: string | null; friendship: Friendship }
  /** For anybody else, by nothing but their name. */
  | { as: 'guest'; name: string; username: string | null; /** What they can do about it: say they met, or see what became of that. */ met: Meeting | 'no' }

/** What somebody who is no member can say of having met one: nothing where nobody can join yet, or where they are here already, one way or another. */
const saysOf = async ({ site, session, member, advisor, settingUp }: Viewer, met: string): Promise<Meeting | 'no'> =>
  member || advisor || settingUp ? 'no' : session ? meetingWith(site.tenant, session.sub, met) : 'may-say'

/**
 * Whoever is not in good standing is nobody to all but those who may let
 * people in, and that is settled before anything else is asked of the
 * database: a question more is a page that is put together in another order,
 * which would tell the two apart.
 */
export const seenAt = async (viewer: Viewer, looking: Omit<Looking, 'sub'>, address: string): Promise<AtTag> => {
  const { site, member } = viewer
  const found = await whoGoesBy(site.tenant, address)
  if (!found) return { as: 'nobody' }
  const [{ username }, isTheirs] = [found, member?.sub === found.sub]
  if (member && isTheirs && !inStanding(member)) return { as: 'on-hold' }
  const isAmongMembers = member !== undefined && inStanding(member) && (looking.seesList || isTheirs)
  if (!inStanding(found) && !(isAmongMembers && looking.confirms)) return { as: 'nobody' }
  if (isAmongMembers) {
    const person = await personFor(site.tenant, { ...looking, sub: member.sub }, found.id)
    return person ? { as: 'member', person, username, friendship: person.isYou ? 'none' : await friendshipOf(site.tenant, member.sub, found.sub) } : { as: 'nobody' }
  }
  const name = nameToAnybody(found)
  return name === null ? { as: 'nobody' } : { as: 'guest', name, username, met: await saysOf(viewer, found.sub) }
}

/** The same for whoever asks for a page: worked out once for the page and its title. */
export const atTag = cache(async (segment: string, address: string): Promise<AtTag> => {
  const [viewer, confirms, { isOpen }] = await Promise.all([viewerOf(segment), isConfirmer(segment), listAccess(segment)])
  return seenAt(viewer, { confirms, seesList: isOpen }, address)
})

/** Whether an address is another way to write the one somebody goes by, or one from before it. */
export const isElsewhere = (username: string | null, address: string): username is string => username !== null && decodeURIComponent(address) !== username
