import { and, asc, eq, inArray, isNull, sql } from 'drizzle-orm'
import { oneAtATime } from './changes.ts'
import { officeNames } from './committee-names.ts'
import { asNamed, isOver, lastSteps, membersAmong, noLongerAsks, rolesHere, rolesWith, rowOf, settleSteps, writeBefore, type CommitteeRow } from './committees.ts'
import { db, type Transaction } from './db.ts'
import { decidedIn, lineIn, LONGEST, type Decided } from './decided.ts'
import type { Say } from './meeting-actions.ts'
import { rolesHeldIn } from './members.ts'
import { bodiesSaid, isNobodyLeft, mayConfirm } from './policy.ts'
import { committeeAsks, committeeResults, committees, committeeSteps, members } from './schema.ts'
import { committeeIn, isBody, isOffice, isSameCommittee, isSeatOn, type Named } from './seats.ts'
import { askedBy, isObject, Refusal, type Review } from './services.ts'
import type { Site } from './site.ts'
import { STANDING } from './standing.ts'

/**
 * `POST /api/v1alpha1/committeeresults`: the service that holds the meetings
 * saying what one decided of who is on a committee: that it was created, who
 * joined it, and who left it.
 *
 * Each decision has a `uid`, and a `revision` that is higher each time it is
 * put right. What was said last takes the place of all that was said of it
 * before, as if it had been so from the start; an older one, or the same
 * again, changes nothing. What was done since, by a later meeting or by hand,
 * goes on holding: each step has its day.
 *
 * Whether whoever met can decide that at all is held against the organization's
 * documents, as they are now, and nobody is put on a committee that is called
 * as an office is: see `committee-names.ts`.
 *
 * Somebody it names who is no member here, or not yet, is on nothing. Once
 * they are one, what was said of them holds.
 */

interface Said extends Decided {
  committee: { id?: string; name: string }
  created?: true
  joined: string[]
  left: string[]
}

/** More than anybody decides on at once. */
const MOST_ACCOUNTS = 1000
const accountsIn = (value: unknown): string[] | undefined =>
  Array.isArray(value) && value.length <= MOST_ACCOUNTS && value.every((one): one is string => typeof one === 'string' && one !== '' && one.length <= 255) ? [...new Set(value)] : undefined

/** What is told, or what is wrong with it. `at` is where the service that tells it is. */
const read = ({ uid, revision, meeting, committee, created, joined = [], left = [], ...others }: Record<string, unknown>, { url: at }: { url: string }): Said | string => {
  const [unknown] = Object.keys(others)
  if (unknown !== undefined) return `spec.${unknown} means nothing here.`
  const decided = decidedIn({ uid, revision, meeting }, at)
  if (typeof decided === 'string') return decided
  const name = isObject(committee) ? lineIn(committee.name) : undefined
  if (!isObject(committee) || !name) return `spec.committee has the name of the committee, in up to ${LONGEST} letters, and its id where the organization’s documents have it.`
  if (committee.id !== undefined && !(typeof committee.id === 'string' && isBody(`committee:${committee.id}`))) return 'spec.committee.id is what the organization’s documents have it by: tools.'
  if (created !== undefined && created !== true) return 'spec.created is true where the meeting created the committee, and else it is left out.'
  const [came, went] = [accountsIn(joined), accountsIn(left)]
  if (!came || !went) return `spec.joined and spec.left are lists of up to ${MOST_ACCOUNTS} accounts, each as the id service names it.`
  if (came.some((one) => went.includes(one))) return 'Nobody joins a committee and leaves it in one decision.'
  return { ...decided, committee: { ...(committee.id === undefined ? {} : { id: committee.id }), name }, ...(created ? { created } : {}), joined: came, left: went }
}

/** Whether nothing came of a decision, as where what was told of it before is taken back. */
const isNothing = ({ created, joined, left }: Said): boolean => !created && joined.length + left.length === 0

/**
 * Whether whoever met can decide that. The members and the board say which
 * committees there are, and who is on each. A committee says it of itself, at
 * its own meeting, where the documents have it vote on who joins. Nobody else
 * does: officers act for the members in between, and a committee is how the
 * members have something done.
 */
const checkBody = async (site: Site, { meeting: { body }, committee, created }: Said): Promise<void> => {
  if (body === 'membership' || body === 'board') return
  const own = committeeIn(body)
  if (own !== undefined && !created) {
    const bodies = await bodiesSaid(site)
    if (!bodies) throw unavailable()
    const goesBy = { id: own, name: '' }
    if (isSameCommittee(goesBy, { id: committee.id ?? '', name: committee.name }) && bodies.committees.some((one) => isSameCommittee(goesBy, one) && one.joining === 'vote')) return
  }
  throw new Refusal(422, 'NotTheirsToDecide', created ? 'Only the members or the board create a committee, at a meeting of theirs.' : 'The members or the board decide who is on a committee, or the committee itself, where the organization’s documents say that it votes on who joins.')
}

const checkName = async (site: Site, { committee }: Said): Promise<void> => {
  const isNamedAsOffice = await officeNames(site)(committee)
  if (isNamedAsOffice === undefined) throw unavailable()
  if (isNamedAsOffice) throw new Refusal(422, 'NamedAsOffice', `“${committee.name}” is the name of an office, and whoever was on a committee called so would have the rights of that. Offices are given in the id service alone. Give the committee another name.`)
}

const unavailable = () => new Refusal(503, 'ServiceUnavailable', 'The organization’s documents can’t be read just now. Send it again in a while.')

const dayOf = (at: Date): string => at.toISOString().slice(0, 10)

/** What a decision comes to for some of those it names. Of a committee that ended since, nobody is on it by what was decided before. */
const stepsFrom = ({ tenant, uid, committee, meeting: { heldOn }, joined, left, toldAt }: typeof committeeResults.$inferSelect, { endedAt }: Pick<CommitteeRow, 'endedAt'>, subs: ReadonlySet<string>) => {
  const step = (sub: string, isOn: boolean) => ({ tenant, committee, sub, isOn, result: uid })
  const those = [...joined.map((sub) => step(sub, true)), ...left.map((sub) => step(sub, false))].filter(({ sub }) => subs.has(sub)).map((one) => ({ ...one, how: 'meeting' as const, day: heldOn, at: toldAt }))
  if (!endedAt || heldOn > dayOf(endedAt)) return those
  const at = new Date(Math.max(endedAt.getTime(), toldAt.getTime()) + 1)
  return [...those, ...those.flatMap(({ sub, isOn }) => (isOn ? [{ ...step(sub, false), how: 'documents' as const, day: dayOf(endedAt), at }] : []))]
}

/** A committee that was only there by what this decision said of it is not there, unless somebody is on it by now, or asks to be. */
const unmake = async (tx: Transaction, { tenant, id }: CommitteeRow, uid: string): Promise<void> => {
  const isIt = and(eq(committees.tenant, tenant), eq(committees.id, id))
  const [row] = await tx.select().from(committees).where(and(isIt, eq(committees.createdBy, uid), isNull(committees.saidAt)))
  if (!row) return
  const isOf = (table: typeof committeeSteps | typeof committeeResults | typeof committeeAsks) => and(eq(table.tenant, tenant), eq(table.committee, id))
  const [stepped, results, asks, roles] = [
    await tx.selectDistinct({ sub: committeeSteps.sub }).from(committeeSteps).where(isOf(committeeSteps)),
    await tx.select({ uid: committeeResults.uid, meeting: committeeResults.meeting }).from(committeeResults).where(isOf(committeeResults)),
    await tx.select({ sub: committeeAsks.sub }).from(committeeAsks).where(isOf(committeeAsks)),
    await rolesHere(tx, tenant),
  ]
  const last = await lastSteps(tx, tenant, id, stepped.map(({ sub }) => sub))
  const isOnBy = results.some((one) => one.uid !== uid && (row.endedAt === null || one.meeting.heldOn > dayOf(row.endedAt)))
  // Of one that was called as an office, a role says who holds that.
  const isOnIt = [...last.values()].some(({ isOn }) => isOn) || (!isOffice(row.name) && roles.some((role) => isSeatOn(role, asNamed(row))))
  if (asks.length > 0 || isOnBy || isOnIt) return
  if (stepped.length + results.length === 0) await tx.delete(committees).where(isIt)
  // Something refers to it still, as the decision itself does, which can come to say once more that there is one.
  else await tx.update(committees).set({ saidAt: sql`now()`, endedAt: sql`now()`, createdBy: null }).where(isIt)
}

/** A meeting creates a committee that was over: it is there again, with whoever that meeting puts on it. */
const remake = async (tx: Transaction, row: CommitteeRow, { uid, created, meeting: { heldOn }, joined }: Said): Promise<CommitteeRow> => {
  if (!isOver(row) || !(created || joined.length > 0)) return row
  // It never was, by what was said last, or else the documents ended it.
  const isUnmade = row.saidAt!.getTime() === row.endedAt!.getTime()
  if (!isUnmade && heldOn <= dayOf(row.endedAt!)) return row
  if (!isUnmade && !created) throw new Refusal(422, 'CommitteeOver', `“${row.name}” is over: the organization’s documents no longer have it. A meeting can create it again.`)
  const [again] = await tx.update(committees).set({ saidAt: null, createdBy: created ? uid : null, ...(isUnmade ? { endedAt: null } : {}) }).where(and(eq(committees.tenant, row.tenant), eq(committees.id, row.id))).returning()
  return again
}

export interface Taken {
  /** The one that holds: this one, or a higher one that was told before. */
  revision: number
  /** Those it names who are no members here. */
  notMembers: string[]
}

export const takeResult = async (tenant: string, said: Said): Promise<Taken> =>
  (await db()).transaction(async (tx) => {
    await oneAtATime(tx, tenant)
    const { uid, revision, meeting } = said
    const [before] = await tx.select().from(committeeResults).where(and(eq(committeeResults.tenant, tenant), eq(committeeResults.uid, uid)))
    const holds = before && before.revision >= revision ? before : undefined
    const named = [...(holds ?? said).joined, ...(holds ?? said).left]
    const people = await membersAmong(tx, tenant, [...named, ...(before ? [...before.joined, ...before.left] : [])])
    const here = new Set(people.map(({ sub }) => sub))
    const notMembers = named.filter((one) => !here.has(one))
    if (holds) return { revision: holds.revision, notMembers }

    // The committee can be what was wrong.
    const [was] = before ? await tx.select().from(committees).where(and(eq(committees.tenant, tenant), eq(committees.id, before.committee))) : []
    const row = await remake(tx, await rowOf(tx, tenant, said.committee, said.created || isNothing(said) ? uid : undefined), said)
    const rows = was && was.id !== row.id ? [was, row] : [row]
    for (const one of rows) await writeBefore(tx, tenant, one, people)
    await tx.delete(committeeSteps).where(and(eq(committeeSteps.tenant, tenant), eq(committeeSteps.result, uid)))
    const kept = { revision, committee: row.id, meeting, joined: said.joined, left: said.left }
    const [result] = await tx.insert(committeeResults).values({ tenant, uid, ...kept }).onConflictDoUpdate({ target: [committeeResults.tenant, committeeResults.uid], set: kept }).returning()
    const steps = stepsFrom(result, row, here)
    if (steps.length > 0) await tx.insert(committeeSteps).values(steps)
    await noLongerAsks(tx, tenant, row.id, said.joined)
    await settleSteps(tx, tenant, rows, people, 'meeting', { meeting })
    if (was && was.id !== row.id) await unmake(tx, was, uid)
    if (isNothing(said)) await unmake(tx, row, uid)
    return { revision, notMembers }
  })

/** Somebody is a member from now on: what meetings decided of them before holds for them, and each committee they are on by that is in the record with the meeting that put them there. In the transaction that makes them one. */
export const takeMembers = async (tx: Transaction, tenant: string, sub: string): Promise<void> => {
  const isNamed = sql`(${committeeResults.joined} @> ${JSON.stringify([sub])}::jsonb or ${committeeResults.left} @> ${JSON.stringify([sub])}::jsonb)`
  const results = await tx.select().from(committeeResults).where(and(eq(committeeResults.tenant, tenant), isNamed)).orderBy(sql`${committeeResults.meeting} ->> 'heldOn'`, asc(committeeResults.toldAt), asc(committeeResults.uid))
  if (results.length === 0) return
  const rows = await tx.select().from(committees).where(and(eq(committees.tenant, tenant), inArray(committees.id, results.map(({ committee }) => committee))))
  const people = await membersAmong(tx, tenant, [sub])
  for (const row of rows) await writeBefore(tx, tenant, row, people)
  const last = new Map(results.map((result) => [result.committee, result]))
  await tx.insert(committeeSteps).values(results.flatMap((result) => stepsFrom(result, rows.find(({ id }) => id === result.committee)!, new Set([sub]))))
  // In the order that they were decided in.
  for (const result of results) if (last.get(result.committee) === result) await settleSteps(tx, tenant, rows.filter(({ id }) => id === result.committee), await membersAmong(tx, tenant, [sub]), 'meeting', { meeting: result.meeting })
}

/** Whether a decision took somebody off a committee by which they could let people in, and nobody can now. It is done all the same, as a vote is theirs. */
const isLastOff = async (site: Site, holds: Pick<Said, 'joined' | 'left'>, before: Pick<Said, 'joined'> | undefined, committee: Named): Promise<boolean> => {
  const { tenant } = site
  const off = [...holds.left, ...(before?.joined ?? []).filter((sub) => !holds.joined.includes(sub))]
  if (off.length === 0 || !(await isNobodyLeft(site, await rolesHeldIn(tenant)))) return false
  const people = await (await db()).select({ sub: members.sub, roles: members.roles, positions: members.positions }).from(members).where(and(eq(members.tenant, tenant), inArray(members.sub, off), inArray(members.status, [...STANDING])))
  return (await Promise.all(people.map((one) => mayConfirm(site, { sub: one.sub, roles: rolesWith(one, committee, true) }, 'Preview')))).includes(true)
}

const reviewFor = (say: Say): Review<Said> => ({
  kind: 'CommitteeResult',
  typ: 'fg-committee+jwt',
  from: ['meetings'],
  read,
  review: async (site, said) => {
    const { tenant } = site
    const [before] = await (await db()).select({ revision: committeeResults.revision, joined: committeeResults.joined, left: committeeResults.left }).from(committeeResults).where(and(eq(committeeResults.tenant, tenant), eq(committeeResults.uid, said.uid)))
    const holds = before && before.revision >= said.revision ? before : said
    // One that changes nothing is for anybody to say.
    if (!isNothing(said) && holds === said) {
      await checkBody(site, said)
      await checkName(site, said)
    }
    const taken = await takeResult(tenant, said)
    const [{ committee }] = await (await db())
      .select({ committee: committees })
      .from(committeeResults)
      .innerJoin(committees, and(eq(committees.tenant, committeeResults.tenant), eq(committees.id, committeeResults.committee)))
      .where(and(eq(committeeResults.tenant, tenant), eq(committeeResults.uid, said.uid)))
    const isLast = await isLastOff(site, holds, before, asNamed(committee))
    return { ...taken, committee: { id: committee.goesBy, name: committee.name }, ...(isLast ? { reason: 'NobodyLeft', message: await say('nobody-left-ended') } : {}) }
  },
})

export const takeCommitteeResult = (request: Request, segment: unknown, say: Say): Promise<Response> => askedBy(request, segment, reviewFor(say))
