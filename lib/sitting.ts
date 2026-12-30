import { committeesHere, isWrittenDown } from './committees.ts'
import { seatsSaid, type Seats } from './policy.ts'
import { isSameCommittee, seatsByName, type Named } from './seats.ts'
import type { Site } from './site.ts'

/** Where somebody sits, and whether the organization's documents say so, or what their roles are called. */
export interface Sitting extends Seats {
  isSaid: boolean
}

const OF_COMMITTEE = 'committee:'

/**
 * Where somebody sits by their roles: as the organization's documents have it,
 * and by what the roles are called where those don't say, or for a committee
 * that a meeting created and none of them has yet. `asked` is one that somebody
 * asks about, also where nothing is known of it here but who heads it. Nobody
 * sits on one that is written down and that the documents no longer have, as
 * the pages show none. Asked once of any roles that several have.
 */
export const sitting = (site: Site, asked?: string): ((roles: readonly string[]) => Promise<Sitting>) => {
  const said = seatsSaid(site)
  const committees = committeesHere(site).then(async (all): Promise<(Named & { isUnsaid?: true })[]> => {
    if (!asked || all.some(({ id }) => id === asked)) return all
    const it = { id: asked, name: asked }
    return all.some((one) => isSameCommittee(one, it)) || !(await isWrittenDown(site.tenant, it)) ? [...all, it] : all
  })
  const found = new Map<string, Promise<Sitting>>()
  const ask = async (roles: readonly string[]): Promise<Sitting> => {
    const [seats, all] = [await (await said)(roles), await committees]
    if (!seats) return { ...seatsByName(roles, all), isSaid: false }
    const { bodies, chairs, keepsMinutes } = seatsByName(roles, all.filter(({ isUnsaid }) => isUnsaid))
    const both = (theirs: readonly string[], byName: readonly string[]) => [...new Set([...theirs, ...byName.filter((body) => body.startsWith(OF_COMMITTEE))])]
    return { bodies: both(seats.bodies, bodies), chairs: both(seats.chairs, chairs), keepsMinutes: both(seats.keepsMinutes, keepsMinutes), isSaid: true }
  }
  return (roles) => {
    const key = JSON.stringify([...roles].sort())
    const seats = found.get(key) ?? ask(roles)
    found.set(key, seats)
    return seats
  }
}

/** Whether a committee is one of the bodies that somebody sits on, or chairs. */
export const isAmong = (bodies: readonly string[], committee: Named): boolean =>
  bodies.some((body) => body.startsWith(OF_COMMITTEE) && (body === OF_COMMITTEE + committee.id || isSameCommittee({ id: body.slice(OF_COMMITTEE.length), name: '' }, { id: committee.id, name: '' })))
