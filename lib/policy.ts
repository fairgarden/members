import { and, isNull, lt, sql } from 'drizzle-orm'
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
  type Disclosure,
  type DocumentPage,
  type EngineName,
  type Policy,
  type PolicyOptions,
  type PolicySource,
} from '@fairgarden/policy'
import type { FormPart as WrittenPart, FormQuestion } from '@fairgarden/policy/drafting'
import { drizzleRevisions, toRow } from '@fairgarden/policy/drizzle'
import { getConfig } from './config.ts'
import { db } from './db.ts'
import { ASKED_DAYS, type Minutes } from './hours-written.ts'
import { forgetMeetingsOf, forgetOldMeetings } from './meetings.ts'
import type { Member } from './members.ts'
import { policies, procedureUrl, receivingAt } from './policy-deliveries.ts'
import { answers, applications, formDrafts, friends, hoursAsked, hoursDeleted, policyDecisions, policyRevisions } from './schema.ts'
import { sharesOf, type Asking, type ShareAsk } from './shares.ts'
import type { Site } from './site.ts'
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
 * Every decision is recorded in `members_policy_decisions`, labelled with the
 * revision that made it, and every revision in `members_policy_revisions`.
 * What a page shows somebody is decided by asking too, and is not recorded:
 * nothing comes of it.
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
type Purpose = 'Preview' | 'Join' | 'Confirm'

/** What a standard of the organization's documents is asked with. */
interface Asked<Told> {
  tenant: string
  facts: Told
}

type Permission = { allow?: boolean; reasons?: Record<string, string>; missing?: string[] }
type Choice = { outcome?: string | null; label?: string | null }
type Statement = { terms?: Record<string, unknown> }
/** A form: its parts in order, each question by its name among `terms`; and those that still need an answer, given the ones there are. */
type Form = Statement & { form?: ({ heading: string } | { words: string } | { question: string })[]; unanswered?: string[] }

/** What somebody answered, by each question's name, as the documents read it. */
export type Values = Record<string, string | string[]>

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
  /** May somebody with these roles change what this service goes by, as that is? */
  administer: { input: Asked<{ roles: string[]; 'which-app': 'members' }> & { user: { name: string }; purpose: Purpose }; result: Permission }
}

const STANDARDS = {
  admit: 'membership.fairgarden.org/policies/joining',
  confirm: 'membership.fairgarden.org/policies/confirming',
  applicants: 'membership.fairgarden.org/policies/applicants',
  start: 'membership.fairgarden.org/policies/starting-status',
  founders: 'membership.fairgarden.org/policies/founding-members',
  application: 'membership.fairgarden.org/policies/application',
  list: 'membership.fairgarden.org/policies/member-list',
  share: 'membership.fairgarden.org/policies/contribution',
  monthlyShare: 'membership.fairgarden.org/policies/monthly-contribution',
  administer: 'procedure.fairgarden.org/policies/administering',
} as const

/** What a new member's status may be. */
const ADMITTED_STATUSES = ['probationary', 'active'] as const
export type AdmittedStatus = (typeof ADMITTED_STATUSES)[number]

/** How long somebody's asking to join is kept after anybody last touched it. */
const APPLICATION_DAYS = 365

const DAY_MS = 24 * 60 * 60 * 1000
let sweptAt = 0

/** With the first decision here and then once a day, forget what was decided longer ago than it is kept, and who asked to join and never came back: a site where little is decided keeps nothing longer for that. */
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
  await database.delete(friends).where(and(isNull(friends.since), lt(friends.createdAt, sql`now() - ${ASKED_DAYS} * interval '1 day'`)))
  await database.delete(formDrafts).where(lt(formDrafts.updatedAt, sql`now() - ${APPLICATION_DAYS} * interval '1 day'`))
}

/** Whether something came of a decision about somebody. What is looked up for a page did not. */
const isDecided = (path: string, input: unknown) => {
  const { user, purpose } = (input ?? {}) as { user?: unknown; purpose?: unknown }
  return user !== undefined && (purpose !== 'Preview' || path.endsWith('/release'))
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

/** Whether they are an officer, whom nothing has to be said of. */
const isOfficer = ({ facts: { roles } }: { facts: { roles: string[] } }) => ({ allow: roles.some((role) => /^officers?$/i.test(role.trim())), reasons: {} })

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
    // What was on offer need not be kept: the result records what left. Nor is what somebody answered, nor how long they worked, wherever it is written that it could not be read.
    erase: { release: ['/input/claims'], application: ['/input/facts'], share: ['/input/facts'], monthlyShare: ['/input/facts'] },
  })
}

let deployed: Policy<MembersDecisions> | undefined
/** What this service was deployed with. */
const asDeployed = (): Policy<MembersDecisions> => (deployed ??= policyFrom(getConfig().policy.source))

const delivered = new WeakMap<PolicySource, Policy<MembersDecisions>>()

/** What a site goes by: the organization's documents as they are now, where procedure has delivered them since this service was deployed. */
const policyAt = async (site: Site): Promise<Policy<MembersDecisions>> => {
  const source = await policies.sourceFor(receivingAt(site))
  if (!source) return asDeployed()
  const policy = delivered.get(source) ?? policyFrom(source)
  delivered.set(source, policy)
  return policy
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

/** Whether somebody with these roles may say what an applicant has done, and so make them a member. */
export const mayConfirm = async (site: Site, { sub, roles }: { sub: string; roles: string[] }, purpose: Purpose): Promise<boolean> => {
  // It is by what somebody is to the organization, so nobody without a role may, whatever it says.
  if (roles.length === 0) return false
  const result = await deciding(async () => (await policyAt(site)).decide('confirm', { tenant: site.tenant, user: { name: sub }, purpose, facts: { roles } }))
  return result?.allow === true
}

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
      const asks = asksIn(disclosed ?? NOTHING, STANDARDS[decision], tenant)
      return {
        names,
        facts: once(asks.flatMap((one) => one.facts)),
        requirements: once(asks.flatMap((one) => one.requirements)),
        decide: (facts) => policy.decide(decision, { tenant, facts }),
        found: new Map(),
      }
    }
    const asking = kept.get(key) ?? read()
    kept.set(key, asking)
    return sharesOf(await asking, minutes)
  })

/** The same of a member, for their own page, their record and the table of everybody alike. Nothing is asked of somebody whose membership is on hold: they can log none. */
export const shareFor = async (site: Site, member: Pick<Member, 'status'>, of: ShareOf, minutes: Minutes): Promise<ShareAsk[] | undefined> => (inStanding(member) ? decideShare(site, of, minutes) : [])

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
const OURS = ['fairgarden/members', ...Object.values(STANDARDS).map((standard) => `org/fairgarden/${standard.split('.')[0]}/policies/${standard.split('/').pop()}`)]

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
