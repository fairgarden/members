import type { Seats } from './policy.ts'

/**
 * Who sits on what, by what their roles are called: for an organization whose
 * documents don't say it of a role. English names alone, and what the documents
 * call a committee in any language. Free of anything that only runs on the
 * server.
 *
 * As procedure reads them: "Secretary", "secretary" and "The Secretary" are
 * one, the Garden Committee is the committee called "Garden", and the officers
 * are the executive committee where nothing else is known.
 */

/** Something people sit on: the whole membership, or a part of it by the name procedure has for it. */
export type Body = 'membership' | 'officers' | 'board' | 'executive' | `committee:${string}`
export const isBody = (value: unknown): value is Body => typeof value === 'string' && /^(?:membership|officers|board|executive|committee:[a-z][a-z0-9-]{0,59})$/.test(value)
const COMMITTEE = 'committee:'
export const committeeIn = (body: Body): string | undefined => (body.startsWith(COMMITTEE) ? body.slice(COMMITTEE.length) : undefined)

/** A name in small letters with a hyphen between two words, and no "the" before it. */
export const nameOf = (words: string): string =>
  words
    .normalize('NFKC')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '')
    .replace(/^the-(?=.)/, '')

/** The same for one of a thing as for several: the committee `tools` is the Tool Committee. */
const bare = (name: string): string => name.replace(/-committee$/, '').replace(/(?<=[a-z]{2}[^s])s$/, '')

/** A committee, by its id in the documents, or what is made of its name. */
export interface Named {
  id: string
  name: string
}

/** Whether two are one committee. */
export const isSameCommittee = (one: Named, other: Named): boolean => {
  const called = ({ id, name }: Named) => [bare(id), bare(nameOf(name))].filter(Boolean)
  return called(one).some((words) => called(other).includes(words))
}

/** What a committee that no document has an id for goes by, as the service that holds the meetings makes one of its name: "The Compost Committee" is `compost`. Undefined where nothing of it can be written so. */
export const idOfName = (name: string): string | undefined => {
  const id = bare(nameOf(name)).normalize('NFKD').replace(/\p{M}/gu, '')
  return isBody(COMMITTEE + id) ? id : undefined
}

const PRESIDES = ['president', 'co-president', 'chair', 'co-chair', 'chairperson', 'chairman', 'chairwoman']
const WRITES = ['secretary', 'co-secretary', 'recording-secretary']
const OFFICERS = [...PRESIDES, ...WRITES, 'vice-president', 'vice-chair', 'vice-chairperson', 'corresponding-secretary', 'treasurer', 'co-treasurer', 'officer', 'officers']
/** Whether a role is that of an officer, by what it is called: "The Treasurer", or "Officer" alone. */
export const isOfficeByName = (role: string): boolean => OFFICERS.includes(nameOf(role))
const EXECUTIVE = ['executive', 'executive-committee', 'executive-committee-member', 'executive-board']
const BOARD = ['board', 'board-member', 'board-of-directors', 'member-of-the-board', 'director', 'trustee', 'board-of-trustees']

const HEAD = '(?:co-)?(?:head|chair|chairperson|chairman|chairwoman|lead|leader|coordinator|convener)'
const HEADS = [new RegExp(`^(.+)-${HEAD}$`), new RegExp(`^${HEAD}-of-(?:the-)?(.+)$`)]
/** Of a committee by that word alone: a membership secretary keeps the list of members, and no minutes. */
const KEEPS = [/^(.+-committee|board)-(?:recording-)?secretary$/, /^(?:recording-)?secretary-of-(?:the-)?(.+-committee|board)$/]
const MEMBER = [/^(.+-committee)-member$/, /^member-of-(?:the-)?(.+-committee)$/]
const PRESIDES_BOARD = /^(?:board-(?:president|chair\w*)|(?:president|chair\w*)-of-(?:the-)?board(?:-of-\w+)?)$/

const ofWhat = (role: string, ways: readonly RegExp[]): string[] => ways.flatMap((way) => way.exec(role)?.[1] ?? [])

/** A name, and what it says somebody is on, for one of a thing or for several: "Members of the Board" is `board` too. */
export const plainly = (name: string): string[] => {
  const said = nameOf(name)
  const on = said.replace(/^(?:co-)?members?-of-(?:the-)?(?=.)/, '').replace(/(?<=.)-members?$/, '')
  return [...new Set([said, on].flatMap((one) => [one, one.replace(/(?<=[a-z]{2}[^s])s$/, '')]))].filter(Boolean)
}

/** Whether a name is that of an office, of the board or of the executive committee, or says that somebody heads a committee or keeps its minutes: whoever has it as a role has the rights of that. */
export const isOffice = (name: string, committees: readonly Named[] = []): boolean =>
  plainly(name).some((one) => {
    const { bodies, chairs, keepsMinutes } = seatsByName([one], [])
    return bodies.length + chairs.length + keepsMinutes.length > 0 || ofWhat(one, [...HEADS, ...KEEPS]).some((over) => /-committee$/.test(over) || committees.some((committee) => isSameCommittee({ id: over, name: over }, committee)))
  })

/** Whether a role is being on a committee and nothing more: its name, or that of a member of it. Whoever heads one has a position besides. */
export const isSeatOn = (role: string, committee: Named): boolean => {
  const said = nameOf(role)
  return [said, ...ofWhat(said, MEMBER)].some((words) => words !== '' && isSameCommittee({ id: words, name: words }, committee))
}

/** What a committee is called in each language that this service speaks: the word its name ends with, or begins with. English is the one that has a word for whoever is on it, too. */
const ENDS = /(?:^|-)(?:committee|commission|task-force)$|.(?:ausschuss|komitee|kommission|위원회|委员会|委員會|কমিটি|کمیٹی)$/u
const BEGINS = /^(?:comit[eé]|comisi[oó]n|commission|comitato|commissione|komitet|komisja|комитет|комиссия|komite|komisyon|لجنة)-./u
const HEADS_IT = /^(?:vorsitz|leiter|leitung)/

/** Whether a role is the title of a position that somebody holds. */
export const isTitle = (role: string, positions: readonly { title: string }[] = []): boolean => positions.some(({ title }) => nameOf(title) === nameOf(role))

/** Whether somebody is on a committee, by their roles. Undefined where all that says so is the title of a position they hold, which is called the same. */
export const isSeated = ({ roles, positions }: { roles: readonly string[]; positions: readonly { title: string }[] }, committee: Named): boolean | undefined => {
  const seats = roles.filter((role) => isSeatOn(role, committee))
  return seats.every((role) => isTitle(role, positions)) ? (seats.length > 0 ? undefined : false) : true
}

/** Which of some committees a role is being on: the one that is called so, before one that is only called much the same. */
export const seatAmong = <Committee extends Named>(role: string, committees: readonly Committee[]): Committee | undefined => {
  const [said, on] = [nameOf(role), committees.filter((committee) => isSeatOn(role, committee))]
  return on.find(({ name }) => [said, ...ofWhat(said, MEMBER)].includes(nameOf(name))) ?? on[0]
}

/** The committee that a role is being on, by its name alone: of one that no document has, as it was ended, or never written down. Undefined for any other role, as is heading one. */
export const committeeNamed = (role: string): Named | undefined => {
  const called = /^member of (?:the )?(.+)$/i.exec(role.trim())?.[1] ?? /^(.+ committee) member$/i.exec(role.trim())?.[1] ?? role.trim()
  const said = nameOf(called)
  if (!(ENDS.test(said) || BEGINS.test(said)) || /^(?:committee|commission|task-force)$/.test(said) || EXECUTIVE.includes(said) || HEADS_IT.test(said) || ofWhat(said, [...HEADS, ...KEEPS]).length > 0) return undefined
  return { id: idOfName(called) ?? madeOf(called), name: called }
}

/** The committee that somebody with a role heads, or keeps the minutes of, by its name: "Tool Committee" of its chair. One of those there are, or else as it is called there. */
export const committeeOver = (role: string, committees: readonly Named[]): Named | undefined => {
  const [over] = ofWhat(nameOf(role), [...HEADS, ...KEEPS])
  if (over === undefined || EXECUTIVE.includes(over)) return undefined
  const known = committees.find((one) => isSameCommittee({ id: over, name: over }, one))
  if (known || !/-committee$/.test(over)) return known
  const called = /^(?:(?:co-)?\p{L}+ of (?:the )?|the )?(.+ committee)\b/iu.exec(role.trim())?.[1]
  return called ? { id: idOfName(called) ?? madeOf(called), name: called } : undefined
}

/** What a committee goes by whose name has no letters that an address is written in: the same each time. */
export const madeOf = (name: string): string => {
  let sum = 0x811c9dc5
  for (const byte of new TextEncoder().encode(name.normalize('NFKC').toLowerCase())) sum = Math.imul(sum ^ byte, 0x01000193) >>> 0
  return `c-${sum.toString(16).padStart(8, '0')}`
}

/** Where somebody sits by the names of their roles, of the committees there are. */
export const seatsByName = (roles: readonly string[], committees: readonly Named[]): Seats => {
  const names = [...new Set(roles.map(nameOf).filter(Boolean))]
  const has = (those: readonly string[]) => names.some((name) => those.includes(name))
  const [bodies, chairs, keepsMinutes] = [new Set<string>(), new Set<string>(), new Set<string>()]

  for (const { id, name } of committees) {
    const called = new Set([bare(id), bare(nameOf(name))])
    const isIt = (words: string) => called.has(bare(words))
    const isOne = (ways: readonly RegExp[]) => names.some((role) => ofWhat(role, ways).some(isIt))
    const [heads, keeps] = [isOne(HEADS), isOne(KEEPS)]
    if (heads) chairs.add(COMMITTEE + id)
    if (keeps) keepsMinutes.add(COMMITTEE + id)
    if (heads || keeps || isOne(MEMBER) || names.some(isIt)) bodies.add(COMMITTEE + id)
  }

  const [presides, writes] = [has(PRESIDES), has(WRITES)]
  const [isBoardsChair, isBoardsSecretary] = [names.some((role) => PRESIDES_BOARD.test(role)), names.some((role) => ofWhat(role, KEEPS).includes('board'))]
  if (has(OFFICERS)) bodies.add('officers')
  if (has(OFFICERS) || has(EXECUTIVE)) bodies.add('executive')
  if (has(BOARD) || isBoardsChair || isBoardsSecretary) bodies.add('board')
  // The president and the secretary are that to the members as well as to the officers; and to a board that they are on.
  for (const body of ['membership', 'officers', 'executive', ...(bodies.has('board') ? ['board'] : [])]) {
    if (presides) chairs.add(body)
    if (writes) keepsMinutes.add(body)
  }
  if (isBoardsChair) chairs.add('board')
  if (isBoardsSecretary) keepsMinutes.add('board')
  return { bodies: [...bodies], chairs: [...chairs], keepsMinutes: [...keepsMinutes] }
}
