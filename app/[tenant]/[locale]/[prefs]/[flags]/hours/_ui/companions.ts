import { friendsOf } from '@fairgarden/members/lib/friends'
import { listingFor } from '@fairgarden/members/lib/listing'
import type { Companion } from './HoursForm'

/** Whom a member who sees the list can say was with them: whoever they came for first, then their friends, then everybody else, each by name. */
export const companionsOf = async (tenant: string, { sub, confirms }: { sub: string; confirms: boolean }, locale: string, first?: string): Promise<Companion[]> => {
  const [{ people }, { friends }] = await Promise.all([listingFor(tenant, { sub, confirms, seesList: true }, locale), friendsOf(tenant, sub, locale)])
  const known = new Set(friends.map(({ id }) => id))
  const rank = (id: string) => (id === first ? 0 : known.has(id) ? 1 : 2)
  return people
    .flatMap(({ id, name, isYou }): Companion[] => (isYou || name === null ? [] : [{ id, name }]))
    .map((one, index) => ({ one, index }))
    .sort((a, b) => rank(a.one.id) - rank(b.one.id) || a.index - b.index)
    .map(({ one }) => one)
}
