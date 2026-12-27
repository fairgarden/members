import { and, eq, inArray } from 'drizzle-orm'
import { db } from './db.ts'
import type { Member } from './members.ts'
import { seenName } from './names.ts'
import type { Notice, Way } from './profile.ts'
import { members } from './schema.ts'
import { inStanding, STANDING } from './standing.ts'

/**
 * The members as other members see them. Everybody in good standing is in the
 * list, by the name they go by; anything else is there only where they wrote
 * it, or chose to show it. What comes out of here is handed to pages, and so
 * to browsers: what whoever is looking may not see is not in it at all, and
 * neither is anybody's `sub`, which is their account's.
 *
 * Whoever may let people in looks after the membership, and is told of
 * everybody's roles, when they joined and how their membership stands.
 */

/** Somebody in the list. */
export interface Listed {
  /** What their page goes by. */
  id: string
  /** What their address ends in, where they have one. */
  username: string | null
  /** What they go by, or null where they gave no name: said in words, never by an address or an ID. */
  name: string | null
  isYou: boolean
  /** What they can help with, as they wrote it. */
  skills: string[]
  /** None where they do not show them. */
  roles: string[]
  /** Null where they do not show it. */
  joinedAt: Date | null
  /** Only for whoever may let people in. */
  status: Member['status'] | null
}

/** Somebody's page: what the list says of them, and what else they chose to share. */
export interface Person extends Omit<Listed, 'status'> {
  bio: string | null
  notice: Notice | null
  ways: Way[]
  /** Only where they told the id service that other members may be shown it: whoever is looking, whatever else they see. */
  email: string | null
  phone: string | null
  /** For whoever may let people in, apart from the rest: how the membership stands, and what they do not show the others. */
  membership: { status: Member['status']; roles: string[]; joinedAt: Date | null } | null
}

/** Who is looking: a member in good standing, whether they may let people in, and whether they may see the list. */
export interface Looking {
  sub: string
  confirms: boolean
  seesList: boolean
}

/** What a member goes by to the others: a name that shows nothing is none. */
export const calledBy = ({ nickname, name }: Pick<Member, 'nickname' | 'name'>): string | null => seenName(nickname) ?? seenName(name)

/** How many are on a page of the list. */
export const PEOPLE_A_PAGE = 1000

const LISTED = {
  id: members.id,
  username: members.username,
  sub: members.sub,
  nickname: members.nickname,
  name: members.name,
  skills: members.skills,
  roles: members.roles,
  showsRoles: members.showsRoles,
  joinedAt: members.joinedAt,
  showsSince: members.showsSince,
  status: members.status,
}

type Found = Pick<Member, keyof typeof LISTED>

/** What everybody who sees them is told. */
const toldOf = (member: Found, { sub }: Looking) => ({
  id: member.id,
  username: member.username,
  name: calledBy(member),
  isYou: member.sub === sub,
  skills: member.skills,
  roles: member.showsRoles ? member.roles : [],
  joinedAt: member.showsSince ? member.joinedAt : null,
})

const listedFrom = (member: Found, looking: Looking): Listed =>
  looking.confirms
    ? { ...toldOf(member, looking), roles: member.roles, joinedAt: member.joinedAt, status: member.status }
    : { ...toldOf(member, looking), status: null }

/** Whom they may see: everybody in good standing, and for whoever may let people in, the others too. Without the list, only themselves. */
const seenBy = ({ sub, confirms, seesList }: Looking) => (confirms ? undefined : and(inArray(members.status, [...STANDING]), seesList ? undefined : eq(members.sub, sub)))

export interface Listing {
  /** Those in good standing. */
  people: Listed[]
  /** How many there are of them, on every page. */
  all: number
  /** Those whose membership is on hold, for whoever may let people in. */
  onHold: Listed[]
  /** The last page there is: the first, where all of them are on it. */
  last: number
}

/** Everybody whoever is looking sees in the list, a page at a time, in the order the names come in a language. Those with no name are last. */
export const listingFor = async (tenant: string, looking: Looking, locale: string, page = 1): Promise<Listing> => {
  const found = await (await db()).select(LISTED).from(members).where(and(eq(members.tenant, tenant), seenBy(looking)))
  const { compare } = new Intl.Collator(locale, { numeric: true })
  // The same from one page to the next, where two go by the same.
  const inOrder = (listed: Found[]) =>
    listed
      .map((member) => listedFrom(member, looking))
      .sort((one, other) => Number(one.name === null) - Number(other.name === null) || compare(one.name ?? '', other.name ?? '') || (one.id < other.id ? -1 : 1))
  const [standing, onHold] = [inOrder(found.filter(inStanding)), inOrder(found.filter((member) => !inStanding(member)))]
  const [from, to] = [(page - 1) * PEOPLE_A_PAGE, page * PEOPLE_A_PAGE]
  return { people: standing.slice(from, to), all: standing.length, onHold: onHold.slice(from, to), last: Math.max(1, Math.ceil(Math.max(standing.length, onHold.length) / PEOPLE_A_PAGE)) }
}

const UUID = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i

/** Somebody's page, for whoever may see it; undefined for anybody else, as where there is nobody. */
export const personFor = async (tenant: string, looking: Looking, id: string): Promise<Person | undefined> => {
  if (!UUID.test(id)) return undefined
  const [member] = await (await db())
    .select()
    .from(members)
    .where(and(eq(members.tenant, tenant), eq(members.id, id), seenBy(looking)))
  if (!member) return undefined
  const { bio, notice, ways, shownEmail, shownPhone, status, roles, joinedAt } = member
  return {
    ...toldOf(member, looking),
    bio,
    notice,
    ways,
    email: shownEmail,
    phone: shownPhone,
    membership: looking.confirms ? { status, roles: member.showsRoles ? [] : roles, joinedAt: member.showsSince ? null : joinedAt } : null,
  }
}
