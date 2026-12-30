import { and, eq, isNull, lt, sql } from 'drizzle-orm'
import {
  asksIn,
  bundleForAnyone,
  createPolicy,
  forAnyone,
  jsonLinesLogger,
  pagesIn,
  PolicyUnavailableError,
  type AskedFact,
  type AskedRequirement,
  type DecisionLogger,
  type DisclosedPackage,
  type Disclosure,
  type DocumentPage,
  type EngineName,
  type Policy,
  type PolicyOptions,
  type PolicySource,
} from '@fairgarden/policy'
import type { FormPart as WrittenPart, FormQuestion } from '@fairgarden/policy/drafting'
import { drizzleRevisions, toRow } from '@fairgarden/policy/drizzle'
import { env, getConfig } from './config.ts'
import { forgetOldQuestions } from './availability.ts'
import { db } from './db.ts'
import { thousandthsOf, waysIn, type Way, type YearsAmount } from './dues-ways.ts'
import { currencyIn } from './dues-written.ts'
import { ASKED_DAYS, type Minutes } from './hours-written.ts'
import { meetingDayIn, type MeetingDay } from './meeting-days.ts'
import { forgetMeetingsOf, forgetOldMeetings } from './meetings.ts'
import type { Member } from './members.ts'
import { deliveredLast, forgetDocuments, olderSource, policies, procedureUrl, receivingAt, type Documents } from './policy-deliveries.ts'
import { forgetOver } from './revocations.ts'
import { answers, applications, committeeAsks, duesAsked, formDrafts, friends, hoursAsked, hoursDeleted, meetingResults, policyDecisions, policyRevisions, reminders } from './schema.ts'
import { isOfficeByName, type Named } from './seats.ts'
import { sharesOf, type Answer, type Asking, type ShareAsk } from './shares.ts'
import type { Site } from './site.ts'
import { PACKAGES, STANDARDS } from './standards.ts'
import { inStanding } from './standing.ts'

/** What pages are made of, for one that a monolith mounts, which has no `@fairgarden/policy` of its own. */
export type { AskedFact, DisclosedPackage, DocumentPage, Layer } from '@fairgarden/policy'

/**
 * This service's decisions, through `@fairgarden/policy`, as the id service
 * makes its own.
 *
 * Who may join, who looks them over and what they are at first is the
 * organization's to say, in its documents: whichever policies there answer
 * the standards below are asked. They decide as they are now, where procedure
 * has delivered them, or else as this service was deployed with them. Where
 * they say nothing of joining, anyone with a verified email address may; and
 * where they say nothing of the list of members, every member sees it. What
 * they say of a member's share of the work is told that member, and stops
 * nobody from anything here.
 *
 * What of a membership a service is told is this service's own rule: all of
 * it. Whether the service is told of it at all was asked of the documents by
 * the id service, before it asked here.
 *
 * What is decided is recorded in `members_policy_decisions`, labelled with the
 * revision that made it, and every revision in `members_policy_revisions`.
 * What a page shows somebody is decided by asking too, and is not recorded:
 * nothing comes of it. Nor is what the id service asks for itself, which goes on
 * to no other service. One that could not be decided is recorded whoever asked.
 */

/**
 * `release`: which of a member's claims go to the service asking, and why
 * not the rest. The reasons travel back to the id service, which shows them
 * to the member while they decide what to share.
 */
export interface ReleaseInput {
  /** The site asked about: a tenant's hostname. */
  tenant: string
  user: { name: string }
  /** The service the claims are for. */
  client: { id: string; name: string }
  /** `Preview` while the member decides, `Release` once they have. */
  purpose: string
  /** Everything this service would answer with. */
  claims: Record<string, unknown>
}

export interface Release {
  claims: Record<string, unknown>
  /** Keyed by what was withheld. */
  reasons: Record<string, string>
}

/** What is known of somebody, by a fact's id, as the documents ask it. */
export type Facts = Record<string, boolean | number | string>

/** Asked to show a page, or because somebody asked to join, or because somebody confirmed something of them. */
export type Purpose = 'Preview' | 'Join' | 'Confirm'

/** What a standard of the organization's documents is asked with. */
interface Asked<Told> {
  tenant: string
  facts: Told
}

type Permission = { allow?: boolean; reasons?: Record<string, string>; missing?: string[] }
type Choice = { outcome?: string | null; label?: string | null; /** Whose it is, by the name the documents have for them: `membership`, `position:treasurer`. */ authority?: string | null }
type Statement = { statement?: string; terms?: Record<string, unknown> }
/** A form: its parts in order, each question by its name among `terms`; and those that still need an answer, given the ones there are. */
type Form = Statement & { form?: ({ heading: string } | { words: string } | { question: string })[]; unanswered?: string[] }

/** What somebody answered, by each question's name, as the documents read it. */
export type Values = Record<string, string | string[]>

/** What is asked of something that a meeting decided. `user` is whom it is about, where something comes of it. */
type OfMeeting = Asked<Facts> & { user?: { name: string }; purpose: Purpose }

type MembersDecisions = {
  release: { input: ReleaseInput; result: Partial<Release> }
  /** May this person join? `confirmed` is who said each thing of them that this service cannot tell, for the record. */
  admit: { input: Asked<Facts> & { user: { name: string }; purpose: Purpose; confirmed?: Record<string, string> }; result: Permission }
  /** May somebody with these roles say what an applicant has done? */
  confirm: { input: Asked<{ roles: string[] }> & { user: { name: string }; purpose: Purpose }; result: Permission }
  /** Who looks them over. */
  applicants: { input: Asked<Record<never, never>>; result: Choice }
  /** What somebody is when they have just joined. */
  start: { input: Asked<Record<never, never>>; result: Choice }
  /** Who the founding agreement names, where the organization was only starting. */
  founders: { input: Asked<Record<never, never>>; result: Statement }
  /** What somebody who wants to join is asked. Whose answers they are is not said, and none is ever recorded: see `erase` below. */
  application: { input: Asked<Values>; result: Form }
  /** May this member, who is in good standing, see the list of members? */
  list: { input: Asked<{ roles: string[]; 'on-probation': boolean }> & { user: { name: string }; purpose: Purpose }; result: Permission }
  /** Is this member doing their share of the work in a year, or in a month? Whose hours they are is not said, and they are never recorded: see `erase` below. */
  share: { input: Asked<Facts>; result: Permission }
  monthlyShare: { input: Asked<Facts>; result: Permission }
  /** What the dues are, in the documents' words; when somebody's are due, and when they are collected; what of them somebody pays who joined in the course of the year; and what is worked out with somebody who can't pay. Whose they are is not said. */
  dues: { input: Asked<Facts>; result: Statement }
  /** The ways there are to pay them, each a schedule among its terms. */
  duesPayment: { input: Asked<Facts>; result: Statement }
  duesTiming: { input: Asked<Facts>; result: Permission }
  duesCollection: { input: Asked<Facts>; result: Permission }
  duesProration: { input: Asked<Facts>; result: Choice }
  duesRelief: { input: Asked<Facts>; result: Choice }
  /** May somebody with these roles keep the record of dues? */
  keepDues: { input: Asked<{ roles: string[] }> & { user: { name: string }; purpose: Purpose }; result: Permission }
  /** Is a member in good standing, by what is known of them here? Whose standing it is is not said, and nothing comes of it: see `erase` below. */
  goodStanding: { input: Asked<Facts>; result: Permission }
  /** Is a membership renewed? */
  renewal: { input: Asked<Facts>; result: Permission }
  /** Which bodies somebody with these roles sits on, which of those they chair, and which they keep the minutes of. */
  seats: { input: Asked<{ roles: string[] }>; result: Statement }
  /** Every body there is, with how somebody comes to be on a committee, and when each meets by itself. */
  bodies: { input: Asked<Record<never, never>>; result: Statement }
  /** Every position there is, and what it is called. */
  positions: { input: Asked<Record<never, never>>; result: Statement }
  /** May this member be on a committee? `confirmed` is who said each thing of them that this service cannot tell, for the record. */
  onCommittee: { input: Asked<Facts> & { user: { name: string }; purpose: Purpose; confirmed?: Record<string, string> }; result: Permission }
  /** May a member vote? Whose vote it is is not said: see `erase` below. */
  voting: { input: Asked<Facts>; result: Permission }
  /** May a meeting suspend a member's rights, and may the executive do it at once in an emergency? May it expel somebody? By what each of these asks, and by how the vote went. */
  suspending: { input: OfMeeting; result: Permission }
  suspendingAtOnce: { input: OfMeeting; result: Permission }
  expelling: { input: OfMeeting; result: Permission }
  /** Which kind of member somebody is, and so whether that turns on a vote. */
  kindOfMember: { input: OfMeeting; result: Choice }
  /** Were enough people there, and were enough of them for it? */
  quorum: { input: OfMeeting; result: Permission }
  deciding: { input: OfMeeting; result: Permission }
  /** May somebody with these roles change what this service goes by, as that is? */
  administer: { input: Asked<{ roles: string[]; 'which-app': 'members' }> & { user: { name: string }; purpose: Purpose }; result: Permission }
}

/** What a new member's status may be. */
const ADMITTED_STATUSES = ['probationary', 'active'] as const
export type AdmittedStatus = (typeof ADMITTED_STATUSES)[number]

/** How long somebody's asking to join is kept after anybody last touched it. */
const APPLICATION_DAYS = 365

/** How long what a meeting decided can be put right where nobody says that its minutes are approved. Those of an annual meeting are approved at the next one, often more than a year later: about 15 months. */
const MINUTES_DAYS = 456

const DAY_MS = 24 * 60 * 60 * 1000
let sweptAt = 0

/** With the first decision here and then once a day, forget what was decided longer ago than it is kept, who asked to join and never came back, and what is known of whoever has no session any more: a site where little is decided keeps nothing longer for that. */
const sweeping: DecisionLogger = async () => {
  if (Date.now() - sweptAt < DAY_MS) return
  sweptAt = Date.now()
  const { retentionDays } = getConfig().policyLog
  const database = await db()
  await database.delete(policyDecisions).where(lt(policyDecisions.decidedAt, sql`now() - ${retentionDays} * interval '1 day'`))
  const gone = await database.delete(applications).where(lt(applications.updatedAt, sql`now() - ${APPLICATION_DAYS} * interval '1 day'`)).returning({ tenant: applications.tenant, sub: applications.sub })
  for (const { tenant, sub } of gone) await forgetMeetingsOf(tenant, sub, database)
  await database.delete(answers).where(lt(answers.updatedAt, sql`now() - ${APPLICATION_DAYS} * interval '1 day'`))
  await database.delete(hoursAsked).where(lt(hoursAsked.createdAt, sql`now() - ${ASKED_DAYS} * interval '1 day'`))
  await database.delete(hoursDeleted).where(lt(hoursDeleted.deletedAt, sql`now() - ${ASKED_DAYS} * interval '1 day'`))
  await forgetOldMeetings(database, APPLICATION_DAYS)
  // What nobody settled of a year long over; and reminders, of which only a month is ever asked about.
  await database.delete(duesAsked).where(lt(duesAsked.askedAt, sql`now() - ${APPLICATION_DAYS} * interval '1 day'`))
  await database.delete(reminders).where(lt(reminders.sentAt, sql`now() - ${APPLICATION_DAYS} * interval '1 day'`))
  await database.delete(friends).where(and(isNull(friends.since), lt(friends.createdAt, sql`now() - ${ASKED_DAYS} * interval '1 day'`)))
  await database.delete(formDrafts).where(lt(formDrafts.updatedAt, sql`now() - ${APPLICATION_DAYS} * interval '1 day'`))
  // Nobody answered it, or it was a no they have long read.
  await database.delete(committeeAsks).where(lt(sql`coalesce(${committeeAsks.declinedAt}, ${committeeAsks.askedAt})`, sql`now() - ${ASKED_DAYS} * interval '1 day'`))
  await forgetOldQuestions(database, retentionDays)
  // The minutes were never approved: what was done by them stays by now, and what it takes to undo it is not kept any longer.
  await database.update(meetingResults).set({ done: { is: 'for-good' } }).where(and(lt(meetingResults.toldAt, sql`now() - ${MINUTES_DAYS} * interval '1 day'`), sql`${meetingResults.done} ->> 'is' in ('accepted', 'changed')`))
  await forgetDocuments(database)
  await forgetOver(database)
}

/** The client that the id service is to this one when it asks for itself, as its own `ACCOUNT_CLIENT_ID` has it, which no service can be: to check a detail, or for name tags, of everybody at once. */
const ID_ITSELF = 'fg-id-account'

/** Whether something came of a decision about somebody. What is looked up for a page did not, nor what stays with the id service. */
const isDecided = (path: string, input: unknown) => {
  const { user, purpose, client } = (input ?? {}) as { user?: unknown; purpose?: unknown; client?: { id?: unknown } }
  return user !== undefined && (path.endsWith('/release') ? client?.id !== ID_ITSELF : purpose !== 'Preview')
}

/**
 * The decision log, with the tenant each decision was made for, which every
 * input here names.
 */
const decisionLog: DecisionLogger = async (entry) => {
  if (entry.error === undefined && !isDecided(entry.path, entry.input)) return
  const tenant = (entry.input as { tenant?: unknown } | undefined)?.tenant
  if (typeof tenant !== 'string') throw new Error(`The ${entry.path} decision names no tenant`)
  await (await db()).insert(policyDecisions).values({ ...toRow(entry), tenant })
}

/** Whether they are an officer, by any of the names there are for one. The id service offers those where the documents have no positions of their own. */
const isOfficer = ({ facts: { roles } }: { facts: { roles: string[] } }) => ({ allow: roles.some(isOfficeByName), reasons: {} })

/** What this service does where the documents say nothing. */
const builtIn: PolicyOptions<MembersDecisions>['builtIn'] = {
  release: ({ claims }) => ({ claims, reasons: {} }),
  admit: () => ({ allow: true, reasons: {} }),
  confirm: isOfficer,
  applicants: () => ({ outcome: null }),
  start: () => ({ outcome: 'active' }),
  founders: () => ({}),
  application: () => ({}),
  list: () => ({ allow: true, reasons: {} }),
  share: () => ({ allow: true, reasons: {} }),
  monthlyShare: () => ({ allow: true, reasons: {} }),
  dues: () => ({}),
  duesPayment: () => ({}),
  duesTiming: () => ({ allow: true, reasons: {} }),
  duesCollection: () => ({ allow: true, reasons: {} }),
  duesProration: () => ({ outcome: null }),
  duesRelief: () => ({ outcome: null }),
  keepDues: isOfficer,
  goodStanding: () => ({ allow: true, reasons: {} }),
  renewal: () => ({ allow: true, reasons: {} }),
  seats: () => ({}),
  bodies: () => ({}),
  positions: () => ({}),
  onCommittee: () => ({ allow: true, reasons: {} }),
  voting: () => ({ allow: true, reasons: {} }),
  suspending: () => ({}),
  suspendingAtOnce: () => ({}),
  expelling: () => ({}),
  kindOfMember: () => ({ outcome: null }),
  quorum: () => ({ allow: true, reasons: {} }),
  deciding: () => ({ allow: true, reasons: {} }),
  administer: isOfficer,
}

const revisions = drizzleRevisions(db, policyRevisions)

const policyFrom = (source: PolicySource | undefined): Policy<MembersDecisions> => {
  const { policyLog } = getConfig()
  return createPolicy<MembersDecisions>({
    name: 'fairgarden/members',
    standards: STANDARDS,
    source,
    builtIn,
    loggers: [decisionLog, sweeping, ...(policyLog.stdout ? [jsonLinesLogger()] : [])],
    labels: { service: 'members' },
    onRevision: revisions.record,
    // What was on offer need not be kept: the result records what left. Nor is what somebody answered, nor how long they worked, nor what a meeting was told they did, wherever it is written that it could not be read.
    erase: { release: ['/input/claims'], application: ['/input/facts'], share: ['/input/facts'], monthlyShare: ['/input/facts'], duesTiming: ['/input/facts'], goodStanding: ['/input/facts'], voting: ['/input/facts'], suspending: ['/input/facts'], suspendingAtOnce: ['/input/facts'], expelling: ['/input/facts'] },
  })
}

let deployed: Policy<MembersDecisions> | undefined
/** What this service was deployed with. */
const asDeployed = (): Policy<MembersDecisions> => (deployed ??= policyFrom(getConfig().policy.source))

const delivered = new WeakMap<PolicySource, Policy<MembersDecisions>>()

/** What a site goes by: the organization's documents as they are now, where procedure has delivered them since this service was deployed. */
const inForceAt = async (site: Site): Promise<Policy<MembersDecisions>> => {
  const source = await policies.sourceFor(receivingAt(site))
  if (!source) return asDeployed()
  const policy = delivered.get(source) ?? policyFrom(source)
  delivered.set(source, policy)
  return policy
}

/** Undefined where there are no documents here, or they can't be read. */
const revisionOf = async (policy: Policy<MembersDecisions>): Promise<string | undefined> => (await policy.disclose().catch(() => undefined))?.revision

/** Those that something was held against before, by the tenant and the revision: few are ever asked for again. */
const older = new Map<string, Policy<MembersDecisions>>()
const MOST_OLDER = 20

/** A version of the documents that isn't in force: what this service was deployed with, or what is kept. */
const olderAt = async ({ tenant }: Site, revision: string): Promise<Policy<MembersDecisions> | undefined> => {
  const key = JSON.stringify([tenant, revision])
  const known = older.get(key)
  if (known) return known
  if ((await revisionOf(asDeployed())) === revision) return asDeployed()
  const source = await olderSource(tenant, revision)
  if (!source) return undefined
  if (older.size >= MOST_OLDER) older.clear()
  const policy = policyFrom(source)
  older.set(key, policy)
  return policy
}

/** What something on a site is decided by: what is in force there, but where it is to be held against another version that can still be had. */
const policyAt = async (site: Site): Promise<Policy<MembersDecisions>> => {
  const inForce = await inForceAt(site)
  if (site.documents === undefined || (await revisionOf(inForce)) === site.documents) return inForce
  return (await olderAt(site, site.documents)) ?? inForce
}

/** Which version of the documents a site goes by, for something to be held against the same one later. Undefined where there are none here, or they can't be read. */
export const documentsAt = async (site: Site): Promise<Documents | undefined> => {
  const policy = await policyAt(site)
  const revision = await revisionOf(policy)
  return revision === undefined ? undefined : { revision, whole: () => policy.bundle() }
}

/** Undefined where the policy could not be evaluated, which is logged here and told to nobody: it is taken as no. */
const deciding = async <T>(decide: () => Promise<T>): Promise<T | undefined> => {
  try {
    return await decide()
  } catch (error) {
    if (!(error instanceof PolicyUnavailableError)) throw error
    console.error('[members] policy could not be evaluated', error.cause)
    return undefined
  }
}

/** If it cannot be decided: nothing. */
export const decideRelease = async (input: ReleaseInput): Promise<Release> => {
  const result = await deciding(() => asDeployed().decide('release', input))
  if (!result) return { claims: {}, reasons: { membership: 'Membership details are unavailable right now.' } }
  return { claims: result.claims ?? {}, reasons: result.reasons ?? {} }
}

/** One of the things the documents ask of somebody before they join, in their words. */
export interface Requirement {
  id: string
  words: string
  /** What it turns on that somebody has to say. */
  facts: string[]
  met: boolean
}

export interface Admission {
  allowed: boolean
  requirements: Requirement[]
  /** What somebody has to say of them before it can be decided, as whoever looks them over is asked it. */
  facts: AskedFact[]
}

/** What a fact might be, to see what else stands in the way before it is known. */
const anything = ({ type, choices = [] }: AskedFact): Facts[string] => (type === 'yes-no' ? false : type === 'choice' ? (choices[0]?.id ?? '') : 0)

/** The same of one that somebody has done: a yes, and as many as anybody asks for. */
const asDone = (fact: AskedFact | undefined): Facts[string] => (!fact || fact.type === 'yes-no' ? true : fact.type === 'choice' ? '' : Number.MAX_SAFE_INTEGER)

const once = <T extends { id: string }>(items: readonly T[]): T[] => [...new Map(items.map((item) => [item.id, item])).values()]

/** Said of them, where the documents give no words for it. */
const wordsOf = ({ reason, facts }: AskedRequirement, asked: readonly AskedFact[]): string =>
  reason ?? asked.filter(({ id }) => facts.includes(id)).map(({ label }) => label).join(', ')

/**
 * May somebody join, by what is known of them, and what is left where they
 * may not? Undefined where that cannot be decided: then nobody joins.
 *
 * A policy that was not told all it asks says what is missing, and not what
 * stands in the way of what it was told: for a page, it is asked again as if
 * the rest were known.
 */
export const decideAdmission = async (
  site: Site,
  { sub, purpose, facts, confirmed }: { sub: string; purpose: Purpose; facts: Facts; confirmed?: Record<string, string> }
): Promise<Admission | undefined> =>
  deciding(async () => {
    const policy = await policyAt(site)
    const { tenant } = site
    const ask = (told: Facts, why: Purpose) => policy.decide('admit', { tenant, user: { name: sub }, purpose: why, facts: told, ...(confirmed && Object.keys(confirmed).length > 0 ? { confirmed } : {}) })
    const { allow, reasons = {}, missing = [] } = await ask(facts, purpose)

    // What an organization's own OPA server goes by is not here to be read, and its reasons are all there is.
    const asks = asksIn((await policy.disclose().catch(() => undefined)) ?? NOTHING, STANDARDS.admit, tenant)
    const asked = once(asks.flatMap((one) => one.facts))
    const requirements = once(asks.flatMap((one) => one.requirements))
    const unknown = asked.filter(({ id }) => missing.includes(id))
    const standing = unknown.length > 0 ? ((await ask({ ...facts, ...Object.fromEntries(unknown.map((fact) => [fact.id, anything(fact)])) }, 'Preview')).reasons ?? {}) : reasons
    return {
      allowed: allow === true,
      requirements: [
        ...requirements.map((one) => ({
          id: one.id,
          words: standing[one.id] ?? wordsOf(one, asked),
          facts: one.facts,
          met: allow === true || (!(one.id in standing) && !one.facts.some((id) => missing.includes(id))),
        })),
        // What a rule written by hand says, which its METADATA does not.
        ...Object.entries(reasons)
          .filter(([id]) => !requirements.some((one) => one.id === id))
          .map(([id, words]) => ({ id, words, facts: [], met: false })),
      ],
      facts: asked,
    }
  })

const NOTHING: Disclosure = { revision: '', organization: {}, layers: [], data: {}, packages: [] }

/** Whether somebody with these roles may say what an applicant has done, and so make them a member. Undefined where that can't be told now. */
const confirms = async (site: Site, { sub, roles }: { sub: string; roles: string[] }, purpose: Purpose): Promise<boolean | undefined> => {
  // It is by what somebody is to the organization, so nobody without a role may, whatever it says.
  if (roles.length === 0) return false
  const result = await deciding(async () => (await policyAt(site)).decide('confirm', { tenant: site.tenant, user: { name: sub }, purpose, facts: { roles } }))
  return result && result.allow === true
}

/** The same, and no where it can't be told. */
export const mayConfirm = async (site: Site, somebody: { sub: string; roles: string[] }, purpose: Purpose): Promise<boolean> => (await confirms(site, somebody, purpose)) === true

/** Whether nobody can let people in as it is, by what those in good standing are here. Not where that can't be told. */
export const isNobodyLeft = async (site: Site, held: readonly string[][]): Promise<boolean> => (await Promise.all(held.map((roles) => confirms(site, { sub: 'listed', roles }, 'Preview')))).every((may) => may === false)

/** Which of the two standards on a member's share is asked, and what each calls the hours it is told. */
const SHARES = {
  year: { decision: 'share', open: 'scheduled-hours', work: 'work-hours' },
  month: { decision: 'monthlyShare', open: 'scheduled-this-month', work: 'worked-this-month' },
} as const
export type ShareOf = keyof typeof SHARES

/** What each policy asks of hours, and what was found out about that: by tenant, and whether of a year or of a month. It is read once, and not for each member. */
const askings = new WeakMap<Policy<MembersDecisions>, Map<string, Promise<Asking>>>()

/** How a member's hours stand against what the documents ask. None where they ask nothing, and undefined where it could not be told. */
export const decideShare = async (site: Site, of: ShareOf, minutes: Minutes): Promise<ShareAsk[] | undefined> =>
  deciding(async () => {
    const policy = await policyAt(site)
    if (policy.engine === 'builtin') return []
    const { tenant } = site
    const { decision, ...names } = SHARES[of]
    const kept = askings.get(policy) ?? new Map<string, Promise<Asking>>()
    askings.set(policy, kept)
    const key = `${tenant} ${of}`
    const read = async (): Promise<Asking> => {
      const disclosed = await policy.disclose().catch(() => {
        // To be read again the next time.
        kept.delete(key)
        return undefined
      })
      const isParents = parentsIn(disclosed ?? NOTHING)
      const { own: asks, isTheirs } = ownAsks(disclosed ?? NOTHING, isParents, STANDARDS[decision], tenant)
      return {
        names,
        facts: once(asks.flatMap((one) => one.facts)),
        requirements: once(asks.flatMap((one) => one.requirements)),
        // What only a parent asks is of the organization, and nothing of a member.
        decide: async (facts) => togetherIn(ownAnswers(await policy.decide(decision, { tenant, facts }), isParents, isTheirs)),
        found: new Map(),
      }
    }
    const asking = kept.get(key) ?? read()
    kept.set(key, asking)
    return sharesOf(await asking, minutes)
  })

/** The same of a member, for their own page, their record and the table of everybody alike. Nothing is asked of somebody whose membership is on hold: they can log none. */
export const shareFor = async (site: Site, member: Pick<Member, 'status'>, of: ShareOf, minutes: Minutes): Promise<ShareAsk[] | undefined> => (inStanding(member) ? decideShare(site, of, minutes) : [])

/** Whether somebody with these roles keeps the record of dues, as somebody looks at a page or does something. */
export const mayKeepDues = async (site: Site, { sub, roles }: { sub: string; roles: string[] }, purpose: Purpose): Promise<boolean> => {
  if (roles.length === 0) return false
  const result = await deciding(async () => (await policyAt(site)).decide('keepDues', { tenant: site.tenant, user: { name: sub }, purpose, facts: { roles } }))
  return result?.allow === true
}

/**
 * A name in the documents, written one way: Rego has a part that is no name of
 * its own in brackets, as every id with a hyphen or a tenant with a dot is,
 * and what is shown of the documents has dots alone. Never compare two that
 * have not both been through here.
 */
const oneWay = (name: string): string => name.replace(/\[\s*("(?:[^"\\]|\\.)*")\s*\]/g, (_, part: string) => `.${JSON.parse(part)}`)

/**
 * Whether a package is a parent organization's, by its name. What a parent
 * says under dues or renewal is of what the organization owes it, as the
 * license a garden pays a land trust for: nothing that a member does.
 */
const parentsIn = ({ layers, packages }: Disclosure): ((name: string) => boolean) => {
  const theirs = new Set(layers.filter(({ role }) => role === 'parent').map(({ path }) => path))
  const names = new Set(packages.filter(({ sources }) => sources.some(({ layer }) => layer !== undefined && theirs.has(layer))).map(({ name }) => oneWay(name)))
  return (name) => names.has(oneWay(name))
}

/** Whether a parent alone answers a question, by the standard that each rule says in its METADATA that it answers. */
const onlyParentsAnswer = ({ packages }: Disclosure, isParents: (name: string) => boolean, standard: string): boolean => {
  const answers = new RegExp(`^#.*\\bstandard:\\s*["']?${standard.replace(/[.]/g, '\\.')}["']?(?=[\\s,}]|$)`, 'm')
  const all = packages.filter(({ sources }) => sources.some(({ layer, text }) => layer !== undefined && answers.test(text)))
  return all.length > 0 && all.every(({ name }) => isParents(name))
}

/** What an organization's own policies ask under one of the standards, and whether a parent alone answers it: read once, for as long as the documents are what they are. */
interface OwnAsks {
  own: ReturnType<typeof asksIn>
  isTheirs: boolean
}
const asksRead = new WeakMap<Disclosure, Map<string, OwnAsks>>()
/** By the tenant as well, of which one that nobody here is can be any. */
const MOST_READ = 1000
const ownAsks = (disclosed: Disclosure, isParents: (name: string) => boolean, standard: string, tenant: string): OwnAsks => {
  const read = asksRead.get(disclosed) ?? new Map<string, OwnAsks>()
  asksRead.set(disclosed, read)
  const key = JSON.stringify([tenant, standard])
  const found = read.get(key) ?? { own: asksIn(disclosed, standard, tenant).filter((one) => !isParents(one.package)), isTheirs: onlyParentsAnswer(disclosed, isParents, standard) }
  if (read.size >= MOST_READ) read.clear()
  read.set(key, found)
  return found
}

/** What only the organization itself says to a question that several can answer: each of its own answers. With one answer alone, `isTheirs` says whose it is. */
const ownAnswers = <Result extends object>(result: Result, isParents: (name: string) => boolean, isTheirs: boolean): Result[] => {
  // Each by the rule that gives it, which is in its package.
  const { by } = result as { by?: { by: string; decision: Result }[] }
  return by ? by.filter((one) => !isParents(one.by.replace(/\.\w+$/, ''))).map(({ decision }) => decision) : isTheirs ? [] : [result]
}

/** Several answers to whether somebody has done what is asked, as one: a yes where each is. */
const togetherIn = (answers: readonly Answer[]): Answer => ({ allow: answers.every(({ allow }) => allow === true), reasons: Object.assign({}, ...answers.map(({ reasons }) => reasons)), missing: answers.flatMap(({ missing = [] }) => missing) })

export interface DuesSaid extends YearsAmount {
  /** What the dues are. */
  words: string
  /** How they are paid, in the documents' words; and each way there is that can be read. */
  payment: string | null
  ways: Way[]
  /** When they are collected; and when somebody's are due who has just joined, which is about nobody else. */
  collected: string[]
  afterJoining: string[]
  /** Set where they say when somebody's are due, and that has not come yet. */
  isNotDueYet?: true
  /** What somebody pays who joined in the course of the year: what each turns on, which is not known here, and what it is then. One alone, and what it turns on is empty, where it is the same either way. */
  prorated: { when: string; says: string }[]
  /** What is worked out with somebody who can't pay. */
  relief: string | null
}

/** What the documents call what the year comes to: by the standard, and as some have it from before. */
const YEARLY = ['amount', 'annual-fee', 'dues']

/** What the organization's own documents say of its members' dues, to somebody who joined on some day. Undefined where they say nothing of any: then there is nothing of dues here. */
export const duesSaid = async (site: Site, joinedAt?: Date): Promise<DuesSaid | undefined> =>
  deciding(async () => {
    const policy = await policyAt(site)
    if (policy.engine === 'builtin') return undefined
    const { tenant } = site
    const disclosed = (await policy.disclose().catch(() => undefined)) ?? NOTHING
    const isParents = parentsIn(disclosed)
    type OfDues = 'dues' | 'duesPayment' | 'duesTiming' | 'duesCollection' | 'duesProration' | 'duesRelief'
    const own = (decision: OfDues) => ownAsks(disclosed, isParents, STANDARDS[decision], tenant).own
    const isTheirs = (decision: OfDues) => ownAsks(disclosed, isParents, STANDARDS[decision], tenant).isTheirs
    const statements = async (decision: 'dues' | 'duesPayment') => {
      const all = ownAnswers(await policy.decide(decision, { tenant, facts: {} }), isParents, isTheirs(decision))
      // Of two that settle the same, the first counts, which is the furthest there is.
      return { words: all.map(({ statement }) => statement?.trim()).filter(Boolean).join('\n\n'), terms: Object.assign({}, ...all.map(({ terms }) => terms).reverse()) as Record<string, unknown> }
    }
    const [{ words, terms }, payment] = await Promise.all([statements('dues'), statements('duesPayment')])
    if (!words) return undefined
    const [yearly, ...others] = YEARLY.flatMap((id) => thousandthsOf(terms[id]) ?? [])

    const reasons = (decision: OfDues) => own(decision).flatMap(({ requirements }) => requirements).flatMap(({ reason }) => reason ?? [])
    const choice = async (decision: 'duesProration' | 'duesRelief', facts: Facts) =>
      ownAnswers(await policy.decide(decision, { tenant, facts }), isParents, isTheirs(decision)).find(({ outcome }) => outcome)?.label ?? null
    const joined = joinedAt && Math.max(0, Math.floor((Date.now() - joinedAt.getTime()) / DAY_MS))
    const timing = joined !== undefined && reasons('duesTiming').length > 0 ? ownAnswers(await policy.decide('duesTiming', { tenant, facts: { 'days-since-joining': joined } }), isParents, false) : []
    const [inSeason] = own('duesProration').flatMap(({ facts }) => facts).filter(({ id }) => id === 'joined-in-season')
    const [so, otherwise] = await Promise.all([choice('duesProration', { 'joined-in-season': true }), choice('duesProration', { 'joined-in-season': false })])
    return {
      words,
      currency: currencyIn(words) ?? currencyIn(payment.words),
      // Two that could be the year's are none.
      yearly: yearly === undefined || others.length > 0 ? null : yearly,
      payment: payment.words || null,
      ways: waysIn(payment.terms),
      collected: [...new Set(reasons('duesCollection'))],
      afterJoining: [...new Set(reasons('duesTiming'))],
      ...(timing.some(({ allow, missing = [] }) => allow !== true && missing.length === 0) ? { isNotDueYet: true as const } : {}),
      prorated: so && otherwise && so !== otherwise ? [{ when: inSeason?.label ?? '', says: so }, { when: inSeason?.negative ?? '', says: otherwise }] : so && so === otherwise ? [{ when: '', says: so }] : [],
      relief: await choice('duesRelief', { 'unable-to-afford': true }),
    }
  })

/**
 * Whether what a member owes is not due yet, by how long ago they joined, as
 * the documents have it: false where they don't say. Whoever has been one for
 * longer than somebody whose dues are due has theirs due as well, so that no
 * more is asked than there are newcomers.
 */
export const newcomersTime = (site: Site): ((joinedAt: Date) => Promise<boolean>) => {
  let least = Infinity
  const asked = new Map<number, Promise<boolean>>()
  return async (joinedAt) => {
    const days = Math.max(0, Math.floor((Date.now() - joinedAt.getTime()) / DAY_MS))
    if (days >= least) return false
    const answer = asked.get(days) ?? duesSaid(site, joinedAt).then((said) => said?.isNotDueYet === true)
    asked.set(days, answer)
    if (!(await answer)) least = Math.min(least, days)
    return answer
  }
}

/** Whether there are dues here at all. */
export const hasDues = async (site: Site): Promise<boolean> => (await duesSaid(site)) !== undefined

/** What is known here that good standing can go by. Whether dues are paid is not in it where nothing is recorded, or where whoever is looking does not keep that record. */
const OF_DUES = ['dues-paid', 'dues-up-to-date', 'dues-waived', 'dues-waived-by-executive'] as const
export type StandingFacts = Partial<Record<(typeof OF_DUES)[number], boolean>>

/** What the documents ask of a member in good standing. */
export interface StandingAsk extends ShareAsk {
  /** It goes by dues, which are kept here, whether or not anything is known of them that tells. */
  isOfDues?: true
}

/** Hours of either kind, which good standing does not tell apart: what the documents call them, and a name for the other kind that no document has. */
const OF_STANDING = { open: 'member-hours', work: '' } as const

/** How a member stands against what the documents ask of one in good standing: none where they ask nothing, and undefined where it could not be told. */
export const decideStanding = async (site: Site, told: StandingFacts, minutes: number): Promise<StandingAsk[] | undefined> =>
  deciding(async () => {
    const policy = await policyAt(site)
    if (policy.engine === 'builtin') return []
    const { tenant } = site
    const disclosed = (await policy.disclose().catch(() => undefined)) ?? NOTHING
    const isParents = parentsIn(disclosed)
    const { own: asks, isTheirs } = ownAsks(disclosed, isParents, STANDARDS.goodStanding, tenant)
    if (isTheirs) return []
    const kept = askings.get(policy) ?? new Map<string, Promise<Asking>>()
    askings.set(policy, kept)
    const facts = once(asks.flatMap((one) => one.facts))
    const known = Object.fromEntries(Object.entries(told).filter(([id]) => facts.some((fact) => fact.id === id)))
    // What was found out holds for whoever is as far with their dues.
    const key = `${tenant} standing ${JSON.stringify(Object.entries(known).sort())}`
    const asking = kept.get(key) ?? Promise.resolve<Asking>({
      names: OF_STANDING,
      facts,
      requirements: once(asks.flatMap((one) => one.requirements)),
      known: new Set(Object.keys(known)),
      decide: async ({ [OF_STANDING.work]: _, ...tried }) => {
        return togetherIn(ownAnswers(await policy.decide('goodStanding', { tenant, facts: { ...known, ...tried } }), isParents, false))
      },
      found: new Map(),
    })
    kept.set(key, asking)
    const stands = await sharesOf(await asking, { open: minutes, work: 0 })
    // A document says why somebody falls short: “This year's dues are not paid yet.” Of one who doesn't, or may not, that would be wrong: then it is what is asked about.
    const { requirements } = await asking
    const goesBy = (id: string) => requirements.find((one) => one.id === id)?.facts ?? []
    const asksFor = (id: string) => facts.filter((fact) => goesBy(id).includes(fact.id)).map(({ label }) => label).join(', ')
    return stands.map((one): StandingAsk => ({
      ...(one.state === 'left' || one.state === 'over' ? one : { ...one, words: asksFor(one.id) || one.words }),
      ...(OF_DUES.some((id) => goesBy(one.id).includes(id)) ? { isOfDues: true as const } : {}),
    }))
  })

/** What the organization's own documents say of renewing a membership, in their words. This service knows of no day one ends, and so asks them nothing. */
export const renewalSaid = async (site: Site): Promise<string[]> =>
  (await deciding(async () => {
    const disclosed = (await (await policyAt(site)).disclose().catch(() => undefined)) ?? NOTHING
    const isParents = parentsIn(disclosed)
    return [...new Set(ownAsks(disclosed, isParents, STANDARDS.renewal, site.tenant).own.flatMap(({ requirements }) => requirements).flatMap(({ reason }) => reason ?? []))]
  })) ?? []

/** Whether a package is for one tenant, where the documents have several organizations' side by side, each under a name of its own. */
const isFor = ({ organization: { tenants } }: Disclosure, tenant: string) => {
  const roots = typeof tenants === 'object' && tenants !== null ? Object.entries(tenants as Record<string, string[]>).map(([root, whose]) => ({ root: root.replaceAll('/', '.'), whose })) : []
  return (name: string): boolean => {
    const [nearest] = roots.filter(({ root }) => name === root || name.startsWith(`${root}.`)).sort((one, other) => other.root.length - one.root.length)
    return !nearest || nearest.whose.includes(tenant)
  }
}

/** How somebody comes to be on a committee: by themselves, by asking whoever heads it, or by a vote of the committee. */
const WAYS_ON = ['open', 'head', 'vote'] as const
export type WayOn = (typeof WAYS_ON)[number]

/** A committee, as the organization's own documents have it. */
export interface SaidCommittee {
  id: string
  name: string
  /** What it does. */
  does: string | null
  /** Null where they don't say. */
  joining: WayOn | null
  /** Null where they name no regular day. */
  meets: MeetingDay | null
}

/** A value that METADATA has under a key, as YAML has it on one line, or in quotes over several. */
const valueIn = (text: string, key: string): string | undefined => {
  const [, quoted, plain] = new RegExp(`^#.*?[\\s{]${key}: *(?:"((?:[^"\\\\]|\\\\[^])*)"|([^\\s"'>|{[][^\\n]*))`, 'm').exec(text) ?? []
  if (quoted === undefined) return plain?.trim() || undefined
  try {
    // In quotes a line folds into a space, and escapes are JSON's.
    return (JSON.parse(`"${quoted.replace(/\s*\n#\s*/g, ' ')}"`) as string).trim() || undefined
  } catch {
    return undefined
  }
}

/** What a committee does, as its record says, or the page beside that where it has one of its own. */
const doesIn = ({ sources, page }: DisclosedPackage): string | null => {
  const kept = sources.map(({ text }) => valueIn(text, 'purpose')).find(Boolean)
  if (!kept?.startsWith('file:')) return kept ?? null
  return /^#+ Purpose[ \t]*\n+([^]*?)(?=\n#+ |\n-{3,}[ \t]*(?:\n|$)|$(?![^]))/m.exec(page?.text ?? '')?.[1].trim() || null
}

/** Whoever meets, as the organization's own documents have it. */
export interface SaidBodies {
  committees: SaidCommittee[]
  /** Everybody else who does, by what this service calls them: the members, the board. */
  others: Named[]
  /** The titles of whoever runs a meeting of any of them, or keeps its minutes. */
  titles: string[]
  /** Whether that is all there is: not where there are no documents, or where not all of them could be read. */
  isAll: boolean
  /** Which version of the documents that is, where they were read here. */
  revision?: string
}
const NOBODY_SAID: SaidBodies = { committees: [], others: [], titles: [], isAll: false }

/** The committees that the organization's own documents have, each by its id, what it is called, what it does, how somebody comes to be on it, and when it meets; and who else meets. Undefined where they can't be asked. */
export const bodiesSaid = async (site: Site): Promise<SaidBodies | undefined> =>
  deciding(async () => {
    const policy = await policyAt(site)
    if (policy.engine === 'builtin') return NOBODY_SAID
    const { tenant } = site
    const read = await policy.disclose().catch(() => 'unread' as const)
    const disclosed = read === 'unread' || !read ? NOTHING : read
    const [isParents, isOurs] = [parentsIn(disclosed), isFor(disclosed, tenant)]
    const answers = ownAnswers(await policy.decide('bodies', { tenant, facts: {} }), isParents, ownAsks(disclosed, isParents, STANDARDS.bodies, tenant).isTheirs).flatMap(({ terms }) => (Array.isArray(terms?.bodies) ? [terms.bodies as unknown[]] : []))
    const met = answers.flat().flatMap((body) => {
      const { id, name, joining, meets, chair, 'keeps-minutes': keeps } = (body ?? {}) as Record<string, unknown>
      return typeof id === 'string' && typeof name === 'string' ? [{ id, name: name.trim(), joining: WAYS_ON.find((way) => way === joining) ?? null, meets: meetingDayIn(meets), titles: [chair, keeps].flatMap((titles) => (typeof titles === 'string' ? titles.split(', ') : [])) }] : []
    })
    const bodies = met.flatMap(({ id, name, joining, meets }): SaidCommittee[] => {
      const [, committee] = /^committee:(.+)$/.exec(id) ?? []
      return committee ? [{ id: committee, name, does: null, joining, meets }] : []
    })
    const written = disclosed.packages.flatMap((one): SaidCommittee[] => {
      const id = /\.committees\.([^.]+)$/.exec(oneWay(one.name))?.[1]
      const { joining = null, meets = null } = bodies.find((body) => body.id === id) ?? {}
      return id && one.title && isOurs(oneWay(one.name)) && !isParents(one.name) ? [{ id, name: one.title.trim(), does: doesIn(one), joining, meets }] : []
    })
    return {
      // What an OPA server of the organization's own goes by is not to be read, and its answer is all there is.
      committees: [...written, ...bodies.filter(({ id }) => !written.some((one) => one.id === id))],
      others: met.flatMap(({ id, name }) => (id.startsWith('committee:') ? [] : [{ id, name }])),
      titles: met.flatMap(({ titles }) => titles),
      isAll: read !== 'unread' && (read !== undefined || answers.length > 0),
      ...(disclosed === NOTHING ? {} : { revision: disclosed.revision }),
    }
  })

/** What a version of the documents can say of what was written down before, by when that was. */
export interface Word {
  /** That what was there is over. */
  ends: (at: Date) => boolean
  /** That what was over is there again. */
  bringsBack: (at: Date) => boolean
}

/**
 * Whether a version of the documents is the one to say what there is. A
 * deployment that is on its way out goes by older ones for a while, beside the
 * one that took its place, and the site would change its mind with each page.
 *
 * Where procedure delivers them, that is the version it delivered last, and no
 * other says anything. Otherwise it is by when each was gone by first, and a
 * process that stays up says nothing of what is newer than itself: with that,
 * documents that go back to an earlier version, and on again, are heard each
 * time. On Vercel one of any deployment can start at any time: there the first
 * is all there is to go by.
 */
export const wordOf = async (site: Site, revision: string): Promise<Word | undefined> => {
  const last = await deliveredLast(site)
  if (last !== undefined) return last === revision ? { ends: () => true, bringsBack: () => true } : undefined
  // Both by the clock of what was written down. None, where the version was not.
  const began = sql<Date>`now() - make_interval(secs => ${process.uptime()})`.mapWith(policyRevisions.firstUsedAt)
  const [found] = await (await db()).select({ at: policyRevisions.firstUsedAt, began }).from(policyRevisions).where(eq(policyRevisions.revision, revision))
  const starts = env('VERCEL') !== undefined
  const since = found && (starts || found.at > found.began ? found.at : found.began)
  return { ends: (at) => since !== undefined && at < since, bringsBack: (at) => starts || (since !== undefined && at < since) }
}

/** A position that the organization's documents have. */
export interface SaidPosition {
  id: string
  title: string
}

/** Every position there is, by the documents: none where they say nothing of any, and undefined where they can't be asked. */
export const positionsSaid = async (site: Site): Promise<SaidPosition[] | undefined> =>
  deciding(async () => {
    const { terms } = await (await policyAt(site)).decide('positions', { tenant: site.tenant, facts: {} })
    return (Array.isArray(terms?.positions) ? (terms.positions as unknown[]) : []).flatMap((one) => {
      const { id, title } = (one ?? {}) as Record<string, unknown>
      return typeof id === 'string' && typeof title === 'string' ? [{ id, title: title.trim() }] : []
    })
  })

/** Whether somebody may be on a committee, and what the documents want of them first. */
export interface OnCommittee {
  isAllowed: boolean
  /** Why not, in the documents' words. */
  reasons: string[]
  /** What nobody can tell here, and so is for them to have done: "Come to one of its meetings." */
  first: string[]
}

/** May a member be on a committee, by what is known of them? What the documents ask that is not known here is told them, and taken as done where they go on. Undefined where it could not be decided: then they may not. */
export const mayBeOnCommittee = async (site: Site, { sub }: { sub: string }, known: Facts, purpose: Purpose): Promise<OnCommittee | undefined> =>
  deciding(async () => {
    const policy = await policyAt(site)
    const { tenant } = site
    const disclosed = (await policy.disclose().catch(() => undefined)) ?? NOTHING
    const isParents = parentsIn(disclosed)
    const { own: asks, isTheirs } = ownAsks(disclosed, isParents, STANDARDS.onCommittee, tenant)
    if (isTheirs) return { isAllowed: true, reasons: [], first: [] }
    const ask = async (facts: Facts, why: Purpose) => togetherIn(ownAnswers(await policy.decide('onCommittee', { tenant, user: { name: sub }, purpose: why, facts, ...(why === 'Preview' ? {} : { confirmed: Object.fromEntries(missing.map((id) => [id, sub])) }) }), isParents, false))
    let missing: readonly string[] = []
    ;({ missing = [] } = await ask(known, 'Preview'))
    const [facts, requirements] = [once(asks.flatMap((one) => one.facts)), once(asks.flatMap((one) => one.requirements))]
    const done = Object.fromEntries(missing.map((id) => [id, asDone(facts.find((fact) => fact.id === id))]))
    const { allow, reasons = {} } = await ask({ ...known, ...done }, purpose)
    return {
      isAllowed: allow === true,
      reasons: [...new Set(Object.values(reasons))],
      first: [...new Set(requirements.filter((one) => one.facts.some((id) => missing.includes(id)) && !(one.id in reasons)).map((one) => wordsOf(one, facts)))],
    }
  })

/** What somebody is on, by the names the documents have for it: `board`, `committee:tools`. */
export interface Seats {
  bodies: string[]
  /** Those of them that they chair, and those that they keep the minutes of. */
  chairs: string[]
  keepsMinutes: string[]
}

const listIn = (term: unknown): string[] => (Array.isArray(term) ? term.filter((one): one is string => typeof one === 'string') : [])

/** Where somebody sits by their roles, as the organization's own documents have it: each time undefined where they don't say, or it can't be told. */
export const seatsSaid = async (site: Site): Promise<(roles: readonly string[]) => Promise<Seats | undefined>> => {
  const policy = await policyAt(site)
  const { tenant } = site
  const disclosed = (await policy.disclose().catch(() => undefined)) ?? NOTHING
  const isParents = parentsIn(disclosed)
  const { isTheirs } = ownAsks(disclosed, isParents, STANDARDS.seats, tenant)
  return (roles) =>
    deciding(async () => {
      const said = ownAnswers(await policy.decide('seats', { tenant, facts: { roles: [...roles] } }), isParents, isTheirs).flatMap(({ terms }) => (Array.isArray(terms?.bodies) ? [terms] : []))
      const all = (term: string) => [...new Set(said.flatMap((terms) => listIn(terms[term])))]
      return said.length > 0 ? { bodies: all('bodies'), chairs: all('chairs'), keepsMinutes: all('keeps-minutes') } : undefined
    })
}

/** What an answer is, by what is known of somebody. What the answer asks for besides, and can't be told here, is taken as one thing and as the other: with nothing left to tell there is one answer, and otherwise there can be both. */
const eitherWay = async (ask: (facts: Facts) => Promise<Answer>, facts: readonly AskedFact[], known: Facts): Promise<Set<boolean>> => {
  const { allow, missing = [] } = await ask(known)
  if (allow === true || missing.length === 0) return new Set([allow === true])
  const typeOf = (id: string) => facts.find((fact) => fact.id === id)?.type ?? 'yes-no'
  const as = (is: boolean, many: number) => ask({ ...known, ...Object.fromEntries(missing.map((id) => [id, typeOf(id) === 'yes-no' ? is : typeOf(id) === 'choice' ? '' : many])) })
  const answers = await Promise.all([true, false].flatMap((is) => [0, Number.MAX_SAFE_INTEGER].map((many) => as(is, many))))
  return new Set(answers.map((one) => one.allow === true))
}

/** What the organization's own documents ask of a member before they say yes or no, and what they answer. Undefined where they don't say. */
const askedOfMember = async (site: Site, decision: 'voting' | 'goodStanding') => {
  const policy = await policyAt(site)
  if (policy.engine === 'builtin') return undefined
  const { tenant } = site
  const disclosed = (await policy.disclose().catch(() => undefined)) ?? NOTHING
  const isParents = parentsIn(disclosed)
  const { own: asks, isTheirs } = ownAsks(disclosed, isParents, STANDARDS[decision], tenant)
  if (isTheirs) return undefined
  const facts = once(asks.flatMap((one) => one.facts))
  return { facts, answer: (known: Facts) => deciding(() => eitherWay(async (told) => togetherIn(ownAnswers(await policy.decide(decision, { tenant, facts: told }), isParents, isTheirs)), facts, known)) }
}

/** What the documents ask of a member who is to vote. */
export interface VotingAsk {
  /** What it turns on, by a fact's id. */
  facts: AskedFact[]
  /** Whether somebody of whom so much is known has a vote: only no where that is so whatever else is. Nobody loses theirs as something here is out of order. */
  decide: (known: Facts) => Promise<boolean>
}

/** Who may vote, as the organization's own documents have it. Undefined where they don't say. */
export const votingSaid = async (site: Site): Promise<VotingAsk | undefined> => {
  const asked = await askedOfMember(site, 'voting')
  return asked && { facts: asked.facts, decide: async (known) => (await asked.answer(known))?.has(true) ?? true }
}

/** Whether a member is in good standing, by what is known of them: everybody, where the documents ask nothing of one. Undefined where that turns on what is not known. */
export const inGoodStanding = async (site: Site): Promise<(known: Facts) => Promise<boolean | undefined>> => {
  const asked = await askedOfMember(site, 'goodStanding')
  return async (known) => {
    const answers = asked ? await asked.answer(known) : new Set([true])
    return answers?.size === 1 ? answers.has(true) : undefined
  }
}

/** What a role can let somebody do in this service, as `broughtBy` asks it. */
export const RIGHTS = ['confirms', 'keeps-dues', 'administers', 'sees-list'] as const
export type Right = (typeof RIGHTS)[number]

/** What was found out of each role, by the tenant and the role: read once for as long as the documents are what they are. */
const brought = new WeakMap<Policy<MembersDecisions>, Map<string, Promise<{ rights: Right[]; isTold: boolean }>>>()
/** Among them are roles that somebody typed, which can be anything. */
const MOST_BROUGHT = 500

/** What one role lets somebody do here, by the documents as they are: nothing, for one that they don't know. */
export const broughtBy = async (site: Site, role: string): Promise<Right[]> => {
  const policy = await policyAt(site)
  const kept = brought.get(policy) ?? new Map<string, Promise<{ rights: Right[]; isTold: boolean }>>()
  brought.set(policy, kept)
  const key = JSON.stringify([site.tenant, role])
  const ask = async () => {
    const [somebody, member] = [{ sub: '', roles: [role] }, { sub: '', roles: [], status: 'active' }]
    const may = await Promise.all([
      mayConfirm(site, somebody, 'Preview'),
      hasDues(site).then((are) => are && mayKeepDues(site, somebody, 'Preview')),
      mayAdminister(site, somebody, 'Preview'),
      // Nothing that every member may do anyway.
      maySeeList(site, member).then(async ({ isOpen }) => !isOpen && (await maySeeList(site, { ...member, roles: [role] })).isOpen),
    ])
    const rights = RIGHTS.filter((_, index) => may[index])
    // That it is nothing can also be that it could not be told.
    return { rights, isTold: rights.length > 0 || (await deciding(() => policy.decide('confirm', { tenant: site.tenant, user: { name: '' }, purpose: 'Preview', facts: { roles: [role] } }))) !== undefined }
  }
  if (kept.size >= MOST_BROUGHT) kept.clear()
  const answer = kept.get(key) ?? ask()
  kept.set(key, answer)
  const { rights, isTold } = await answer
  if (!isTold) kept.delete(key)
  return rights
}

/** Whether somebody may see the list of members. */
export interface ListAnswer {
  isOpen: boolean
  /** Why not, in the documents' words, and none where they give none. Not there at all where that could not be told, which is no as well. */
  reasons?: string[]
}

/** What the documents say of a member in good standing: of nobody else are they asked. See `listAnswerFor`. */
export const maySeeList = async (site: Site, { sub, roles, status }: { sub: string; roles: string[]; status: string }): Promise<ListAnswer> => {
  const result = await deciding(async () => (await policyAt(site)).decide('list', { tenant: site.tenant, user: { name: sub }, purpose: 'Preview', facts: { roles, 'on-probation': status === 'probationary' } }))
  // They ask for something that this service cannot tell: whatever they say without it is a guess.
  if (!result || (result.missing ?? []).length > 0) return { isOpen: false }
  return result.allow === true ? { isOpen: true } : { isOpen: false, reasons: Object.values(result.reasons ?? {}) }
}

/** Whether somebody with these roles may change what this service goes by, from here: to a draft, which is agreed to as any other. */
export const mayAdminister = async (site: Site, { sub, roles }: { sub: string; roles: string[] }, purpose: Purpose): Promise<boolean> => {
  if (roles.length === 0) return false
  const result = await deciding(async () => (await policyAt(site)).decide('administer', { tenant: site.tenant, user: { name: sub }, purpose, facts: { roles, 'which-app': 'members' } }))
  return result?.allow === true
}

/** A question of the application, as the documents have it. */
export type Question = Omit<FormQuestion, 'id' | 'options'> & { id: string; options?: { id: string; label: string }[] }
export type FormPart = Exclude<WrittenPart, { question: FormQuestion }> | { question: Question }

export interface ApplicationForm {
  /** From its top to its foot. */
  parts: FormPart[]
  questions: Question[]
}

const isQuestion = (term: unknown): term is Question => {
  const { asks, answer } = (term ?? {}) as Partial<Question>
  return typeof asks === 'string' && typeof answer === 'string'
}

/** The form each site had when it could last be told, to read what somebody sent by where it cannot. */
const lastForms = new Map<string, ApplicationForm>()
const MOST_FORMS = 200

export const lastApplicationForm = ({ tenant }: Pick<Site, 'tenant'>): ApplicationForm | undefined => lastForms.get(tenant)

/** What the organization asks of somebody who wants to join. Undefined where it asks nothing; and `unavailable` where that cannot be told now: then nobody joins. */
export const applicationForm = async (site: Site): Promise<ApplicationForm | 'unavailable' | undefined> => {
  const result = await deciding(async () => (await policyAt(site)).decide('application', { tenant: site.tenant, facts: {} }))
  if (!result) return 'unavailable'
  const { form = [], terms = {} } = result
  const parts = form.flatMap((part): FormPart[] => {
    if (!('question' in part)) return [part]
    const term = Object.hasOwn(terms, part.question) ? terms[part.question] : undefined
    return isQuestion(term) ? [{ question: { ...term, id: part.question } }] : []
  })
  const questions = parts.flatMap((part) => ('question' in part ? [part.question] : []))
  if (questions.length === 0) return undefined
  if (lastForms.size >= MOST_FORMS) lastForms.clear()
  lastForms.set(site.tenant, { parts, questions })
  return { parts, questions }
}

/** Which questions still need an answer, given these. Undefined where that cannot be told: then nothing is handed in. */
export const unansweredIn = async (site: Site, values: Values): Promise<string[] | undefined> =>
  (await deciding(async () => (await policyAt(site)).decide('application', { tenant: site.tenant, facts: values })))?.unanswered

/** A rule that the organization's own documents have for something a meeting decides. */
export interface MeetingRule {
  /** What it asks, each once. */
  facts: AskedFact[]
  /** Whether it lets them, by what is known: not where something is missing that it asks for, which it says. Undefined where it can't be asked now. */
  decide: (facts: Facts, about?: { sub: string }) => Promise<{ isAllowed: boolean; /** Why not, in its words. */ reasons: string[]; missing: string[]; /** Those that say no. */ by: { policy: string; title: string }[] } | undefined>
}
export type RuleOf = 'suspending' | 'suspendingAtOnce' | 'expelling' | 'kindOfMember' | 'quorum' | 'deciding'

/** What the organization's own documents say of whatever a meeting has this service do. */
export interface MeetingRules {
  /** The rule there is for something; undefined where they have none, or a parent alone has. */
  ruleOf: (what: RuleOf) => MeetingRule | undefined
  /** What joining asks, each once; and which policy asks each thing that has to be so, by its id. */
  joining: AskedFact[]
  joiningBy: (requirements: readonly string[]) => { policy: string; title: string }[]
  /** Who looks over whoever asks to join, by the name the documents have for them. Null where they don't say. */
  looksOver: string | null
}

/** None where there are no documents here to go by, or an OPA server of the organization's own has them, which says nothing of what it asks. Undefined where they can't be read now. */
export const meetingRules = async (site: Site): Promise<MeetingRules | null | undefined> =>
  deciding(async () => {
    const policy = await policyAt(site)
    if (policy.engine === 'builtin') return null
    const { tenant } = site
    const disclosed = await policy.disclose().catch((error: unknown) => {
      throw new PolicyUnavailableError('disclose', error)
    })
    if (!disclosed) return null
    const isParents = parentsIn(disclosed)
    const { authority = null } = await policy.decide('applicants', { tenant, facts: {} })
    const titled = ({ package: name, title }: OwnAsks['own'][number]) => ({ policy: oneWay(name), title: title ?? oneWay(name) })
    const joining = asksIn(disclosed, STANDARDS.admit, tenant)
    return {
      joining: once(joining.flatMap(({ facts }) => facts)),
      joiningBy: (requirements) => joining.filter((one) => one.requirements.some(({ id }) => requirements.includes(id))).map(titled),
      looksOver: authority,
      ruleOf: (what) => {
        const { own, isTheirs } = ownAsks(disclosed, isParents, STANDARDS[what], tenant)
        if (own.length === 0 || isTheirs) return undefined
        return {
          facts: once(own.flatMap(({ facts }) => facts)),
          decide: (facts, about) =>
            deciding(async () => {
              const answer = await policy.decide(what, { tenant, facts, purpose: about ? 'Confirm' : 'Preview', ...(about ? { user: { name: about.sub } } : {}) })
              const { allow, reasons = {}, missing = [] } = togetherIn(ownAnswers(answer as Permission, isParents, isTheirs))
              const saysNo = own.filter(({ requirements }) => requirements.some(({ id }) => id in reasons))
              return { isAllowed: allow === true, reasons: [...new Set(Object.values(reasons))], missing: [...missing], by: (saysNo.length > 0 ? saysNo : own).map(titled) }
            }),
        }
      },
    }
  })

/** Who the documents say looks applicants over, in their words. Undefined where they do not say. */
export const whoConfirms = async (site: Site): Promise<string | undefined> => {
  const result = await deciding(async () => (await policyAt(site)).decide('applicants', { tenant: site.tenant, facts: {} }))
  return result?.outcome ? (result.label ?? undefined) : undefined
}

/** What somebody who joins now is at first. */
export const startingStatus = async (site: Site): Promise<AdmittedStatus> => {
  const result = await deciding(async () => (await policyAt(site)).decide('start', { tenant: site.tenant, facts: {} }))
  // Where they say, and not in a way this service knows, the one that gives least.
  return ADMITTED_STATUSES.find((status) => status === result?.outcome) ?? 'probationary'
}

/**
 * Whether the organization's documents say who may join, so there are rules to
 * join by. Without procedure there are none to wait for: they are as this
 * service was deployed with them.
 */
export const hasRules = async (site: Site): Promise<boolean> => {
  if (!procedureUrl(site)) return true
  const running = await policyAt(site)
  if (running.engine === 'builtin') return false
  try {
    const whole = await running.disclose()
    // An OPA server of the organization's own keeps its documents to itself.
    return !whole || asksIn(whole, STANDARDS.admit, site.tenant).length > 0
  } catch (error) {
    console.error('[members] the policy could not be read', error)
    return false
  }
}

/** The first members, as the founding agreement in force names them, each on a line here: a name, and the office they take. It has them in a sentence, with a semicolon after each. */
export const foundersIn = async (site: Site): Promise<string | undefined> => {
  const result = await deciding(async () => (await policyAt(site)).decide('founders', { tenant: site.tenant, facts: {} }))
  const listed = result?.terms?.members
  return typeof listed === 'string' && listed.trim() !== '' ? listed.split(/\s*;\s*/).join('\n') : undefined
}

/** What it asks of the organization's policy, and the name a policy says it is shown by. */
const OURS = ['fairgarden/members', ...PACKAGES]

/**
 * What the organization's own policies say of joining and of being a member:
 * its page has them, and is the terms of membership to whoever reads it,
 * whatever it is called here. The rest of the organization's policy is for
 * whoever keeps that to show, and to whom.
 */
const ABOUT = ['membership.fairgarden.org/policies/'] as const

const whomAt = ({ tenant }: Pick<Site, 'tenant'>) => ({ standards: ABOUT, tenant })

export interface ShownPolicy {
  engine: EngineName
  /** The organization's policies on membership, marked `about`, and what they go by. Absent where there are none, and where an OPA server has them. */
  disclosure?: Disclosure
  /** Those of the organization, as its documents have them, in their order. */
  pages: DocumentPage[]
  /** It could not be read, or is not signed by the organization. What went wrong is logged here, and not told to whoever asks. */
  unavailable?: true
}

/** The policy in force on a site, for whoever comes by. Reading it asks nothing of it. */
export const policyForAnyone = async (site: Site): Promise<ShownPolicy> => {
  const running = await policyAt(site)
  try {
    const whole = await running.disclose()
    if (!whole) return { engine: running.engine, pages: [] }
    const disclosure = forAnyone(whole, OURS, whomAt(site))
    return { engine: running.engine, disclosure, pages: pagesIn(disclosure) }
  } catch (error) {
    console.error('[members] the policy could not be read', error)
    return { engine: running.engine, pages: [], unavailable: true }
  }
}

/** The last bundle that was asked for on each site, as anyone may have it: it is taken apart for that once, and not each time. */
const shared = new Map<string, { revision: string; file: Uint8Array }>()
const MOST_SHARED = 20

/** The same policies as a bundle any opa reads, with its revision. Undefined where no bundle decides; throws where it cannot be read. */
export const bundleShared = async (site: Site): Promise<{ revision: string; file: Uint8Array } | undefined> => {
  const running = await policyAt(site)
  const [whole, bundle] = [await running.disclose(), await running.bundle()]
  if (!whole || !bundle) return undefined
  const kept = shared.get(site.tenant)
  if (kept?.revision === whole.revision) return kept
  const copy = { revision: whole.revision, file: bundleForAnyone(bundle, OURS, whomAt(site)) }
  if (shared.size >= MOST_SHARED) shared.clear()
  shared.set(site.tenant, copy)
  return copy
}
