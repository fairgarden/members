import { cache } from 'react'
import { lookedOverLongAgo } from '@fairgarden/members/lib/availability'
import { isConfirmer } from '@fairgarden/members/lib/confirmer'
import { countDuesAsks } from '@fairgarden/members/lib/dues'
import { isAskedByFriend } from '@fairgarden/members/lib/friends'
import { countAsked } from '@fairgarden/members/lib/hours'
import { ifFound } from '@fairgarden/members/lib/if-found'
import { isKeeper } from '@fairgarden/members/lib/keeper'
import { listAccess } from '@fairgarden/members/lib/list-access'
import { committeeAsksFor, NOBODY_ASKS } from '@fairgarden/members/lib/committee-list'
import { claimedOf, metBy, type Claimed, type Met } from '@fairgarden/members/lib/meetings'
import { countApplications } from '@fairgarden/members/lib/members'
import { notHereYet, yetToGive } from '@fairgarden/members/lib/organization'
import { reminderSays, type SaidReminder } from '@fairgarden/members/lib/reminder-says'
import { remindersFor } from '@fairgarden/members/lib/reminders'
import { inStanding } from '@fairgarden/members/lib/standing'
import type { Waits } from '@fairgarden/members/lib/ui/WaitsForYou'
import { viewerOf } from '@fairgarden/members/lib/viewer'

/** Everything that waits for a member, or that they wait for. */
export interface Waiting extends Waits {
  /** What they are reminded of. */
  reminders: SaidReminder[]
  /** Who says that they met. */
  claimed: Claimed[]
  /** Whom they said they met before they joined, and who has not confirmed it. */
  met: Met[]
}

export const NOTHING_WAITS: Waiting = { reminders: [], claimed: [], met: [], isAsked: false, isFriendAsking: false, isAvailabilityOld: false, committees: NOBODY_ASKS, applicants: 0, duesAsks: 0, notHere: 0, toGive: 0 }

const lookUp = async (segment: string): Promise<Waiting> => {
  const { site, member } = await viewerOf(segment)
  if (!member || !inStanding(member)) return NOTHING_WAITS
  const { tenant } = site
  const [confirms, keeps, { isOpen }] = await Promise.all([isConfirmer(segment), isKeeper(segment), listAccess(segment)])
  const [reminders, claimed, met, asked, isFriendAsking, longAgo, committees, applicants, duesAsks, away, toGive] = await Promise.all([
    remindersFor(site, member),
    claimedOf(tenant, member.sub),
    metBy(tenant, member.sub),
    countAsked(tenant, member.sub),
    // Only somebody they can see.
    isOpen ? isAskedByFriend(tenant, member.sub) : false,
    lookedOverLongAgo(tenant, member.sub),
    committeeAsksFor(site, member.sub, confirms),
    confirms ? countApplications(tenant) : 0,
    keeps ? countDuesAsks(tenant, member.sub) : 0,
    confirms ? notHereYet(tenant) : [],
    confirms ? yetToGive(tenant) : [],
  ])
  return { reminders: reminders.map((one) => ({ ...one, says: reminderSays(one) })), claimed, met: met.filter(({ isConfirmed }) => !isConfirmed), isAsked: asked > 0, isFriendAsking, isAvailabilityOld: longAgo !== undefined, committees, applicants, duesAsks, notHere: away.length, toGive: toGive.length }
}

/** What waits for the member who is looking, for their first page, the page of their reminders, and what stands in for those: worked out once for all. Nothing does while their membership is on hold, nor for anybody else. Undefined where it can't be looked up. */
export const waitsFor = cache((segment: string): Promise<Waiting | undefined> => ifFound('what waits for somebody', lookUp(segment)))
