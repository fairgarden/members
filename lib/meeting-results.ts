import { and, eq, notInArray, or, sql } from 'drizzle-orm'
import { tellAndSend } from './afterwards.ts'
import { keepChange, oneAtATime } from './changes.ts'
import { membersAmong } from './committees.ts'
import { db, type Transaction } from './db.ts'
import { beforeHold, changeStanding, endHolds, lastChange, standingToday, standsAs } from './holds.ts'
import { LONGEST_REASON, wordsOf } from './hours-written.ts'
import { tellOfJoining } from './joining.ts'
import { isUndone, planOf, readResult, refused, type Planned, type Said, type Say } from './meeting-actions.ts'
import { AddressUnprovenError, admitIn, findMember, NoLongerAskingError, type Application, type Member } from './members.ts'
import { othersWhoConfirm } from './membership.ts'
import { asNoMember } from './people.ts'
import { documentsAt, mayConfirm } from './policy.ts'
import { keepDocuments } from './policy-deliveries.ts'
import { hold } from './revocations.ts'
import {
  advisors,
  applications,
  availability,
  committeeAsks,
  committeeSteps,
  dues,
  duesAsked,
  duesWays,
  friends,
  hours,
  hoursAsked,
  meetingResults,
  meetings,
  members,
  membershipChanges,
  referrals,
  type ActionAnswer,
  type ActionDone,
} from './schema.ts'
import { askedBy, Refusal, type Review } from './services.ts'
import { signsInAgain } from './signals.ts'
import type { Site } from './site.ts'

/**
 * `POST /api/v1alpha1/meetingresults`: the service that holds the meetings
 * saying what one decided that this service does: see `meeting-actions.ts`.
 *
 * Each decision has a `uid`, and a `revision` that is higher each time it is
 * put right. What is said last takes the place of what was said before, as if
 * it had been so from the start: what was done is put back as it was, all of
 * it or nothing, and what is right is done instead. With no values it is only
 * put back. An older one, or the same again, changes nothing, and has the
 * answer that there was.
 *
 * Where the same is done to the same person after all, only what is written
 * of it is put right: the reason, and which meeting it was. Nothing is done
 * again, whatever has become of them since.
 *
 * The documents are asked where anything is new but the reason and which
 * meeting it was, and not as only the minutes are approved. It is held against
 * the version that it was held against first (`policyAt`), which is kept for
 * that (`keepDocuments`): they can say something else by now than on the day
 * it was decided.
 *
 * Something can't be put back once somebody has done anything with it, as an
 * officer who changed a status since, or a new member who logged hours. Then
 * it stays, and the answer says so: that is for people to put right. That a
 * hold ended on its day is part of what was decided, and nobody's doing.
 *
 * What is done is done by the meeting, in the record and to everybody. Nobody
 * is named for it.
 */

type Kept = typeof meetingResults.$inferSelect
type Done = ActionDone | null
type OfIs<Is extends ActionDone['is']> = Extract<ActionDone, { is: Is }>
interface Outcome {
  answer: ActionAnswer
  done: Done
  /** What was done before can't be put right: it is what holds, and not what was told now. */
  stays?: true
}
/** What a decision comes to: something to do, or why that isn't done, or not yet; nothing after all; or what it was before, but for what is written of it. */
type ToDo = Planned | ActionAnswer | 'nothing' | 'as-before'
const isPlan = (todo: ToDo): todo is Planned => typeof todo === 'object' && 'is' in todo

const isIt = ({ tenant }: Pick<Site, 'tenant'>, uid: string) => and(eq(meetingResults.tenant, tenant), eq(meetingResults.uid, uid))
const DONE: ActionAnswer = { state: 'Done' }

/** In whatever order it was written. */
const written = (value: object | null | undefined): string => JSON.stringify(Object.entries(value ?? {}).sort(([one], [other]) => (one < other ? -1 : 1)))
/** Whether nothing of what was decided is another than it was told before. */
const isToldAgain = (kept: Kept, { action, values, vote, meeting }: Pick<Said, 'action' | 'vote' | 'meeting'> & { values: Kept['values'] }): boolean => kept.action === action && kept.meeting.body === meeting.body && written(kept.values) === written(values) && written(kept.vote) === written(vote)
/** The same but for the reason, which there still is one of, and for which day the meeting was, which is still before the one a hold ends on. */
const isAsBefore = (kept: Kept, said: Said): boolean => {
  const { because, until } = said.values
  if (!isToldAgain(kept, { ...said, values: { ...said.values, ...('because' in kept.values ? { because: kept.values.because } : {}) } })) return false
  const reason = wordsOf(String(because))
  return (kept.action === 'accept-applicant' || (because !== undefined && reason !== '' && reason.length <= LONGEST_REASON)) && (!until || String(until) > said.meeting.heldOn)
}
/** What is done to whom, whatever it was decided by. */
const deedOf = ({ action, values: { applicant, member, status, until } }: Pick<Kept, 'action' | 'values'>): string => JSON.stringify([action, applicant ?? null, member ?? null, status ?? null, until || null])

const isMember = (tenant: string, sub: string) => and(eq(members.tenant, tenant), eq(members.sub, sub))

/** Whether how somebody stands has not been changed since a decision changed it. */
const isAsLeft = async (tx: Transaction, member: Member, done: OfIs<'accepted' | 'changed'>): Promise<boolean> => (await lastChange(tx, member)) === (done.left === undefined ? done.change : done.left)

/** What is written of a decision is put right where it was done: why, and which meeting it was; and of the end that a hold had by itself, which meeting that was. */
const putRight = async (tx: Transaction, { tenant, meeting: before }: Kept, { change, left }: OfIs<'accepted' | 'changed'>, { meeting, values: { because } }: Said): Promise<void> => {
  const isOne = (id: string) => and(eq(membershipChanges.tenant, tenant), eq(membershipChanges.id, id))
  await tx.update(membershipChanges).set({ meeting, ...(because === undefined ? {} : { because: wordsOf(String(because)) }) }).where(isOne(change))
  if (left) await tx.update(membershipChanges).set({ meeting }).where(and(isOne(left), sql`${membershipChanges.meeting} = ${JSON.stringify(before)}::jsonb`))
}

/** Whether anything came of somebody being a member: what they did, or anybody else did with them, which would be gone if they had never been one. What meetings decided of them is not, as it holds again once they are one: whether that still holds now is `isAsLeft`. */
const hasBegun = async (tx: Transaction, { tenant, sub, positions, bio, skills, notice, ways }: Member): Promise<boolean> => {
  if (positions.length > 0 || bio !== null || skills.length > 0 || notice !== null || ways.length > 0) return true
  const theirs = [
    [hours, hours.sub],
    [hoursAsked, hoursAsked.sub],
    [dues, dues.sub],
    [duesWays, duesWays.sub],
    [duesAsked, duesAsked.sub],
    [referrals, referrals.referrer],
    [meetings, meetings.member],
    [friends, friends.asker],
    [friends, friends.asked],
    [committeeAsks, committeeAsks.sub],
    [availability, availability.sub],
  ] as const
  const any = or(
    ...theirs.map(([table, whose]) => sql`exists (select 1 from ${table} where ${table.tenant} = ${tenant} and ${whose} = ${sub})`),
    sql`exists (select 1 from ${committeeSteps} where ${and(eq(committeeSteps.tenant, tenant), eq(committeeSteps.sub, sub), notInArray(committeeSteps.how, ['meeting', 'documents']))})`,
    sql`exists (select 1 from ${membershipChanges} where ${and(eq(membershipChanges.tenant, tenant), eq(membershipChanges.sub, sub), notInArray(membershipChanges.through, ['meeting', 'documents']))})`
  )
  const { rows } = await tx.execute<{ any: boolean }>(sql`select ${any} as any`)
  return rows[0].any
}

/** A row as JSON has it, and as it was. */
const packed = (row: object): Record<string, unknown> => JSON.parse(JSON.stringify(row)) as Record<string, unknown>
const DATES = ['declinedAt', 'appliedAt', 'updatedAt', 'toldIdAt', 'invitedAt', 'since', 'createdAt']
const unpacked = <Row>(row: Record<string, unknown>): Row => Object.fromEntries(Object.entries(row).map(([name, value]) => [name, DATES.includes(name) && typeof value === 'string' ? new Date(value) : value])) as Row

/** Somebody is accepted, as whoever may let people in would by hand. Undefined where what they were looked over by is no longer so. */
const accept = async (tx: Transaction, { tenant }: Site, { applicant, application, known, status }: Extract<Planned, { is: 'accepting' }>, { meeting }: Said, say: Say): Promise<Outcome | undefined> => {
  const already = await findMember(tenant, applicant, tx)
  if (already?.status === 'lapsed') return { answer: await refused(say, 'Lapsed', 'has-ended'), done: null }
  if (already?.status === 'suspended') return { answer: await refused(say, 'OnHold', 'is-suspended'), done: null }
  if (already) return { answer: { ...DONE, reason: 'AlreadySo', message: await say('already-so') }, done: { is: 'nothing' } }
  const [asking] = await tx.select().from(applications).where(and(eq(applications.tenant, tenant), eq(applications.sub, applicant))).for('update')
  if (!application || !asking || asking.updatedAt.getTime() !== application.updatedAt.getTime()) return undefined
  const [advisor] = await tx.select().from(advisors).where(and(eq(advisors.tenant, tenant), eq(advisors.sub, applicant)))
  try {
    // Whatever of it was written until it turned out that they can't be is taken back.
    const member = await tx.transaction((within) => admitIn(within, tenant, { ...asking, status }, { asked: true }))
    const change = await keepChange(tx, 'meeting', { ...member, roles: [] }, null, { meeting, changedAt: member.joinedAt })
    return { answer: DONE, done: { is: 'accepted', sub: applicant, change: change!, application: packed(asking), known: [...known], advisor: advisor ? packed(advisor) : null } }
  } catch (error) {
    if (error instanceof AddressUnprovenError) return { answer: await refused(say, 'AddressUnproven', 'address-unproven'), done: null }
    if (error instanceof NoLongerAskingError) return { answer: await refused(say, 'NotWaiting', 'not-waiting'), done: null }
    throw error
  }
}

/** They are no member, and never were: they wait as they did. False where something came of it. */
const unaccept = async (tx: Transaction, { tenant }: Site, done: OfIs<'accepted'>): Promise<boolean> => {
  const { sub, application, advisor } = done
  const member = await findMember(tenant, sub, tx)
  if (!member) return true
  if (!(await isAsLeft(tx, member, done)) || (await hasBegun(tx, member))) return false
  // What they said of whom they met is theirs again, and not a member's.
  await tx.update(meetings).set({ joinedAs: null }).where(and(eq(meetings.tenant, tenant), eq(meetings.sub, sub)))
  await tx.delete(members).where(isMember(tenant, sub))
  const { email, name, referredBy } = member
  await tx.insert(applications).values({ ...unpacked<Application>(application), email: email ?? String(application.email), name, referredBy, updatedAt: sql`now()` })
  if (advisor) await tx.insert(advisors).values(unpacked<typeof advisors.$inferInsert>(advisor)).onConflictDoNothing()
  await asNoMember(tx, tenant, member)
  await signsInAgain(tx, tenant, sub)
  return true
}

type Standing = Pick<Member, 'status' | 'heldUntil'>
const standing = ({ status, heldUntil }: Standing): Standing => ({ status, heldUntil })
const isSame = (one: Standing, other: Standing): boolean => one.status === other.status && one.heldUntil === other.heldUntil

/** What somebody is to be, from what they were: or why it can't be that, or that it was so already. */
const standingBy = async (tx: Transaction, member: Member, from: Standing, { to, until }: Extract<Planned, { is: 'changing' }>, say: Say): Promise<Standing | ActionAnswer> => {
  const already = async (): Promise<ActionAnswer> => ({ ...DONE, reason: 'AlreadySo', message: await say('already-so') })
  const is = { suspended: from.status === 'suspended', ended: from.status === 'lapsed' }
  if (to === 'lapsed') return is.ended ? already() : { status: 'lapsed', heldUntil: null }
  if (is.ended) return refused(say, 'Lapsed', 'has-ended')
  if (to === 'suspended') return is.suspended && (until === null || until === from.heldUntil) ? already() : { status: 'suspended', heldUntil: until }
  if (to === 'before') return is.suspended ? { status: (await beforeHold(tx, member)).status, heldUntil: null } : already()
  if (is.suspended) return refused(say, 'OnHold', 'is-suspended')
  return from.status === to ? already() : { status: to, heldUntil: null }
}

/** Of a hold that was over by the time it was told, all there is is what the record says of it: that goes with it. */
const forgetOverHold = async (tx: Transaction, tenant: string, { change }: OfIs<'changed'>): Promise<void> => {
  await tx.delete(membershipChanges).where(and(eq(membershipChanges.tenant, tenant), eq(membershipChanges.id, change), sql`${membershipChanges.until} is not null`, sql`${membershipChanges.status} <> 'suspended'`, eq(membershipChanges.statusBefore, membershipChanges.status)))
}

/** Somebody stands as they did before a decision, or as they would by today; and what was decided of them before that can be put right again. */
const putBack = async (tx: Transaction, member: Member, done: OfIs<'changed'>, { meeting }: Said): Promise<void> => {
  const to = await standingToday(tx, member, done.before, member)
  if (!isSame(member, to)) await changeStanding(tx, member, { ...member, ...to }, 'meeting', { meeting, ...(to.status === 'suspended' ? { until: to.heldUntil } : {}) })
  await forgetOverHold(tx, member.tenant, done)
  await standsAs(tx, member, done.after)
}

/** How somebody stands is changed. `was` is what the same decision made of them before it was put right: it is then one change from what they are to what they should be. */
const change = async (tx: Transaction, member: Member, was: OfIs<'changed'> | undefined, todo: Extract<Planned, { is: 'changing' }>, said: Said, say: Say): Promise<Outcome> => {
  const { tenant, sub } = member
  const { meeting } = said
  const from = was ? await standingToday(tx, member, was.before, member) : standing(member)
  const by = await standingBy(tx, member, from, todo, say)
  if ('state' in by) {
    if (was) await putBack(tx, member, was, said)
    return { answer: by, done: by.state === 'Done' ? { is: 'nothing' } : null }
  }
  // Nobody is suspended for a day that is over: the record says from when to when it was.
  const to = await standingToday(tx, member, by, from)
  if (was && to.status === 'suspended' && ![from.status, 'suspended'].includes(member.status)) {
    // What they were before a hold is what they are again after it: that is looked up in the record.
    await putBack(tx, member, was, said)
    const [now] = await membersAmong(tx, tenant, [sub])
    return change(tx, now, undefined, todo, said, say)
  }
  const after = was ? was.after : await lastChange(tx, member)
  const why = { meeting, because: todo.because, ...(by.status === 'suspended' ? { until: by.heldUntil } : {}) }
  if (was) await forgetOverHold(tx, tenant, was)
  const isChanged = !isSame(member, to)
  const id = isChanged ? await changeStanding(tx, member, { ...member, ...to }, 'meeting', why) : await keepChange(tx, 'meeting', member, member, why)
  return { answer: DONE, done: { is: 'changed', sub, before: was ? was.before : from, after, change: id!, ...(isChanged ? {} : { left: await lastChange(tx, member) }) } }
}

const carryOut = async (tx: Transaction, site: Site, said: Said, kept: Kept | undefined, todo: ToDo, say: Say): Promise<Outcome | 'again'> => {
  const { tenant } = site
  const was = kept?.done ?? null
  if (was?.is === 'for-good') return isToldAgain(kept!, said) ? { answer: DONE, done: was } : { answer: await refused(say, 'CannotBeUndone', 'cannot-be-undone'), done: was, stays: true }
  if (was && (todo === 'as-before' || (isPlan(todo) && deedOf(kept!) === deedOf(said)))) {
    if (was.is !== 'accepted' && was.is !== 'changed') return { answer: kept!.answer, done: was }
    await putRight(tx, kept!, was, said)
    return { answer: DONE, done: was }
  }
  if (todo === 'as-before') return { answer: await waits(say), done: null }

  const changedSince = async (): Promise<Outcome> => ({ answer: await refused(say, 'ChangedSince', 'changed-since'), done: was, stays: true })
  if (was?.is === 'accepted' && !(await unaccept(tx, site, was))) return changedSince()
  const about = was?.is === 'changed' ? was : undefined
  const [theirs] = about ? await membersAmong(tx, tenant, [about.sub]) : []
  if (about && theirs && !(await isAsLeft(tx, theirs, about))) return changedSince()
  const isStillAbout = theirs !== undefined && isPlan(todo) && todo.is === 'changing' && todo.member === theirs.sub
  if (about && theirs && !isStillAbout) await putBack(tx, theirs, about, said)

  if (!isPlan(todo)) return { answer: todo === 'nothing' ? DONE : todo, done: null }
  if (todo.is === 'accepting') return (await accept(tx, site, todo, said, say)) ?? 'again'
  const [member] = await membersAmong(tx, tenant, [todo.member])
  if (!member) return { answer: await refused(say, 'NotAMember', 'not-a-member'), done: null }
  return change(tx, member, isStillAbout ? about : undefined, todo, said, say)
}

const waits = async (say: Say): Promise<ActionAnswer> => ({ state: 'Waiting', reason: 'MinutesNotApproved', message: await say('waits') })

/** What a decision comes to by now. The documents are asked only where something is new that they can turn on. */
const todoOf = async (site: Site, said: Said, kept: Kept | undefined, say: Say): Promise<ToDo> => {
  const { action, values, approved } = said
  if (Object.keys(values).length === 0) return 'nothing'
  const done = kept?.done
  // Nothing of it changes any more: no need to ask.
  if (done?.is === 'for-good') return 'as-before'
  if (kept && isAsBefore(kept, said)) {
    const waited = kept.answer.state === 'Waiting'
    if (done || (waited && !approved)) return 'as-before'
    // It was theirs to decide as it was told: it only waited for the minutes.
    if (waited) return { is: 'changing', member: String(values.member), to: 'lapsed', because: wordsOf(String(values.because)), until: null }
  }
  const plan = await planOf(site, said, say, done?.is === 'accepted' ? { application: unpacked<Application>(done.application), known: done.known } : undefined)
  return 'is' in plan && !isUndone(action) && !approved ? waits(say) : plan
}

/** Whom a decision keeps from letting people in, by the documents as they are now, where nobody else can. Undefined where that isn't so. */
const lastWho = async (site: Site, { action, values }: Said, todo: ToDo): Promise<string | undefined> => {
  const isOne = (action === 'put-on-hold' || action === 'end-membership') && (isPlan(todo) || todo === 'as-before' || (todo !== 'nothing' && todo.state === 'Waiting'))
  const member = isOne ? await findMember(site.tenant, String(values.member)) : undefined
  const now: Site = { ...site, documents: undefined }
  return member && (await mayConfirm(now, member, 'Preview')) && (await othersWhoConfirm(now, member.sub)).length === 0 ? member.sub : undefined
}

/** The same answer, but that it says so where nobody is left who can let people in. It is done all the same: the vote was theirs. */
const withNobodyLeft = async (tx: Transaction, { tenant }: Site, last: string | undefined, answer: ActionAnswer, say: Say): Promise<ActionAnswer> => {
  if (last === undefined) return answer
  if (answer.state === 'Waiting') return { ...answer, reason: 'NobodyLeft', message: await say('nobody-left-then') }
  const status = answer.state === 'Done' && answer.reason === undefined ? (await findMember(tenant, last, tx))?.status : undefined
  return status === 'suspended' || status === 'lapsed' ? { ...answer, reason: 'NobodyLeft', message: await say(status === 'lapsed' ? 'nobody-left-ended' : 'nobody-left') } : answer
}

/** What is said to a decision, and done for it. */
const settle = async (site: Site, said: Said, kept: Kept | undefined, todo: ToDo, say: Say): Promise<ActionAnswer | 'again'> => {
  const { tenant, documents = null } = site
  const { uid, revision, meeting, action, values, vote = null, approved } = said
  const last = await lastWho(site, said, todo)
  const about = [...new Set([...(isPlan(todo) ? [todo.is === 'accepting' ? todo.applicant : todo.member] : []), ...(kept?.done && 'sub' in kept.done ? [kept.done.sub] : [])])].sort()
  // Whoever's hold is over by today is what they were before it first.
  for (const sub of about) await endHolds(tenant, sub)
  return (await db()).transaction(async (tx) => {
    await oneAtATime(tx, tenant)
    // Before any row, and both of two: see `revocations.ts`.
    for (const sub of about) await hold(tx, tenant, sub)
    const [now] = await tx.select().from(meetingResults).where(isIt(site, uid))
    if (now?.revision !== kept?.revision) return 'again'
    const outcome = await carryOut(tx, site, said, now, todo, say)
    if (outcome === 'again') return outcome
    const { stays } = outcome
    const answer = await withNobodyLeft(tx, site, last, outcome.answer, say)
    // From then on nothing of it changes any more, and what it would take to put it back is not kept.
    const done: Done = outcome.done && outcome.done.is !== 'nothing' && approved ? { is: 'for-good' } : outcome.done
    const told = { action, values, vote, meeting, approved }
    const row = { revision, answer, done, ...(stays ? {} : told) }
    await tx.insert(meetingResults).values({ tenant, uid, documents, ...told, ...row }).onConflictDoUpdate({ target: [meetingResults.tenant, meetingResults.uid], set: row })
    return answer
  })
}

/** Which documents a decision is held against that is told for the first time: those in force, which are kept for as long as it can be put right. */
const documentsFor = async (site: Site): Promise<string | undefined> => {
  const documents = await documentsAt(site)
  if (documents) await keepDocuments(site.tenant, documents)
  return documents?.revision
}

export const takeResult = async (site: Site, said: Said, say: Say): Promise<{ revision: number } & ActionAnswer> => {
  for (let tries = 0; tries < 3; tries += 1) {
    const [kept] = await (await db()).select().from(meetingResults).where(isIt(site, said.uid))
    if (kept && kept.revision >= said.revision) return { revision: kept.revision, ...kept.answer }
    // What it was held against first: the documents can be others by now, or become others while this goes on.
    const at: Site = { ...site, documents: kept ? (kept.documents ?? undefined) : await documentsFor(site) }
    const settled = await settle(at, said, kept, await todoOf(at, said, kept, say), say)
    if (settled !== 'again') return { revision: said.revision, ...settled }
  }
  throw new Refusal(503, 'ServiceUnavailable', 'Somebody is changing the same just now. Send it again in a while.')
}

/** `after` has something done once the answer is sent: nobody waits for the id service, or for whoever else is told. */
export const takeMeetingResult = (request: Request, segment: unknown, say: Say, after: (work: () => Promise<void>) => void): Promise<Response> => {
  const review: Review<Said> = {
    kind: 'MeetingResult',
    typ: 'fg-action+jwt',
    from: ['meetings'],
    read: readResult,
    about: ({ uid }) => uid,
    review: async (site, said) => {
      const taken = await takeResult(site, said, say)
      const { applicant } = said.values
      // As where somebody is let in by hand.
      if (taken.state === 'Done' && applicant !== undefined) after(() => tellOfJoining(site, String(applicant)))
      after(() => tellAndSend(site))
      return taken
    },
  }
  return askedBy(request, segment, review)
}
