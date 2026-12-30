import { bodiesSaid, broughtBy, positionsSaid, seatsSaid } from './policy.ts'
import { committeeNamed, isOffice, isSameCommittee, nameOf, plainly } from './seats.ts'
import type { Site } from './site.ts'

/**
 * What a committee can be called. Being on one is a role by its name, and a
 * role is all that says what somebody may do, here and by the documents: on a
 * committee called "President", everybody would have a president's rights. Who
 * holds an office is for the id service alone to say, so nobody is put on a
 * committee that has the name of one.
 */

/** Whether a committee has the name of an office: of a position, the board or whoever else meets, however it is written, and in whatever language the documents have it. By its name alone where it is none, and undefined where the documents can't be asked just now. */
export const officeNames = (site: Site): ((committee: { id?: string; name: string }) => Promise<boolean | undefined>) => {
  const said = Promise.all([bodiesSaid(site), positionsSaid(site), seatsSaid(site)])
  return async ({ id, name }) => {
    const [bodies, positions, seats] = await said
    const names = [name, ...(id === undefined ? [] : [id])]
    if (names.some((one) => isOffice(one, bodies?.committees))) return true
    if (!bodies || !positions) return undefined

    const isWritten = bodies.committees.some((one) => isSameCommittee(one, { id: id ?? '', name }))
    // A committee can be called what the members are, and be none of them.
    const others = bodies.others.filter((one) => one.id !== 'membership' || !isWritten)
    const taken = new Set([...positions.flatMap(({ id: goesBy, title }) => [goesBy, title]), ...others.map((one) => one.name), ...bodies.titles].map(nameOf))
    if (names.flatMap(plainly).some((one) => taken.has(one))) return true

    for (const one of new Set([name, ...plainly(name)])) {
      const { bodies: on = [], chairs = [], keepsMinutes = [] } = (await seats([one])) ?? {}
      if (on.some((body) => !body.startsWith('committee:')) || chairs.length + keepsMinutes.length > 0) return true
    }
    // The documents can let a committee do something here by its name, and that is what it is on it for; but not what is no committee's name to them or to anybody.
    return !isWritten && !committeeNamed(name) && (await broughtBy(site, name)).length > 0
  }
}
