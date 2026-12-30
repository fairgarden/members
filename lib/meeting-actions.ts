import type { JWTPayload } from 'jose'
import { admissionOf, applicantOf, boxOfFact, numberIn, type Applicant } from './admission.ts'
import { decidedIn, type Decided } from './decided.ts'
import { isDay, LONGEST_REASON, wordsOf } from './hours-written.ts'
import { applicationsOf, findApplication, findMember, type Application } from './members.ts'
import { toldName } from './names.ts'
import { bodiesSaid, mayConfirm, meetingRules, startingStatus, type AdmittedStatus, type AskedFact, type Facts, type MeetingRule, type MeetingRules } from './policy.ts'
import type { ActionAnswer, ConfirmedFact } from './schema.ts'
import { committeeIn, isBody, isSameCommittee, type Body } from './seats.ts'
import { isObject, listedFor, Refusal, type Listed } from './services.ts'
import type { Site } from './site.ts'

/**
 * `GET /api/v1alpha1/meetingactions`: what this service does for a meeting
 * that decided it, as far as this organization's documents let whoever meets
 * decide that; and whether they let it, with the vote there was, once a
 * meeting has.
 *
 * It is what somebody can do here by hand, and nothing more: accept somebody
 * who asked to join, suspend a membership, and end that again, end a
 * membership, and say which of the two kinds of member somebody is.
 *
 * Whose each is:
 *
 * - Whoever may let people in decides, at a meeting of theirs, what any of
 *   them can do here alone: the officers, or a committee that the documents
 *   leave it to.
 * - The members themselves, at theirs, whatever the documents have them vote
 *   on: on accepting somebody, on suspending a member's rights, on expelling
 *   one, on who is a full member. Such a rule is then what it is decided by,
 *   and nobody else does. In an organization whose documents have no meeting
 *   of the members, the board is who it leaves that to.
 * - The executive, where the documents have it act at once in an emergency.
 *
 * Without documents that can be read here nobody is offered anything: there is
 * nothing to say whose it is.
 */

/** Those there are. */
const ACTIONS = ['accept-applicant', 'put-on-hold', 'take-off-hold', 'end-membership', 'change-tier'] as const
export type ActionId = (typeof ACTIONS)[number]
export const isAction = (value: unknown): value is ActionId => (ACTIONS as readonly unknown[]).includes(value)
/** Ending a membership is told to the services somebody is signed in to, and to them: that can't be as if it had never been. */
export const isUndone = (action: ActionId): boolean => action !== 'end-membership'

/** What there are words for, in the language of whoever asks: see `_locales` beside the routes. */
export type Word =
  | ActionId
  | 'who'
  | 'why'
  | 'until'
  | 'status-now'
  | 'active'
  | 'probationary'
  | 'yes'
  | 'no'
  | 'no-name'
  | 'not-theirs'
  | 'documents-say-no'
  | 'not-all-said'
  | 'vote-not-counted'
  | 'not-carried'
  | 'not-waiting'
  | 'still-changing'
  | 'address-unproven'
  | 'not-a-member'
  | 'is-suspended'
  | 'has-ended'
  | 'changed-since'
  | 'cannot-be-undone'
  | 'already-so'
  | 'waits'
  | 'nobody-left'
  | 'nobody-left-ended'
  | 'nobody-left-then'
/** Several things at once are put after each other as that language does. */
export type Say = (word: Word, args?: Record<string, string | readonly string[]>) => Promise<string>

/** Something that an action asks for. */
export interface Ask {
  name: string
  kind: 'person' | 'amount' | 'date' | 'words' | 'one-of'
  title: string
  options?: { value: string; title: string }[]
  /** What an amount is of: "hours". */
  unit?: string
  help?: string
  optional?: true
}

export interface MeetingAction {
  id: ActionId
  title: string
  /** Whether it can be put back as it was. Where it can't, it waits for the minutes to be approved. */
  undo: boolean
  asks: Ask[]
}

/** What a meeting decided: something this service does, or with no values, that it was not that after all. */
export interface Said extends Decided {
  action: ActionId
  values: Record<string, string | number>
  /** Only where it was counted. */
  vote?: Vote
  /** The minutes are, and so nothing of it changes any more. */
  approved: boolean
}
export interface Vote {
  for: number
  against: number
  present: number
  entitled: number
}

export const unavailable = () => new Refusal(503, 'ServiceUnavailable', 'The organization’s documents can’t be read just now. Send it again in a while.')

/** Whoever meets, by the documents. */
interface Meeting {
  body: Body
  /** Whether they decide for the whole organization. */
  isAssembly: boolean
  isExecutive: boolean
  /** What somebody who sits there is, by which the documents tell whether they may let people in. */
  roles: string[]
}

const whoMeets = async (site: Site, body: Body): Promise<Meeting> => {
  const bodies = await bodiesSaid(site)
  if (!bodies) throw unavailable()
  const named = (id: string) => bodies.others.find((one) => one.id === id)?.name
  const own = committeeIn(body)
  const committee = own === undefined ? undefined : bodies.committees.find((one) => isSameCommittee({ id: own, name: '' }, one))
  const called = [body, named(body)].filter((one) => one !== undefined)
  return {
    body,
    isAssembly: body === (named('membership') === undefined && named('board') !== undefined ? 'board' : 'membership'),
    // The officers are the executive committee, where the documents have no other.
    isExecutive: body === 'executive' || (body === 'officers' && named('executive') === undefined),
    roles: body === 'membership' ? [] : own !== undefined ? (committee ? [committee.name] : []) : body === 'executive' ? [...called, 'officers'] : called,
  }
}

/** By what somebody decides something: a rule of the documents for it, where they have one; and what a meeting of theirs that decides it says of an applicant. */
interface Right {
  rule?: MeetingRule
  settles: readonly string[]
}

/** What whoever meets can decide, by the documents. */
const rightsOf = async (site: Site, rules: MeetingRules, { body, isAssembly, isExecutive, roles }: Meeting): Promise<Map<ActionId, Right>> => {
  // As it is asked of somebody who would do it here by hand.
  const byHand = await mayConfirm(site, { sub: 'meeting', roles }, 'Preview')
  const [suspending, atOnce, expelling, kinds] = (['suspending', 'suspendingAtOnce', 'expelling', 'kindOfMember'] as const).map(rules.ruleOf)
  const isVoted = kinds?.facts.some(({ id }) => id === 'voted-full' || id === 'voted-new') ?? false
  const found = new Map<ActionId, Right>()
  const has = (action: ActionId, rule?: MeetingRule, settles: readonly string[] = []) => found.set(action, { ...(rule ? { rule } : {}), settles })

  const welcome = isAssembly ? ['members-welcomed', 'welcomed-at-a-meeting'] : committeeIn(body) === undefined ? [] : ['committee-welcomed']
  if (byHand || (isAssembly && (rules.looksOver === body || welcome.some((id) => rules.joining.some((fact) => fact.id === id))))) has('accept-applicant', undefined, [...welcome, 'application-reviewed'])

  const isEmergency = isExecutive && atOnce !== undefined
  if (isAssembly && suspending) has('put-on-hold', suspending)
  else if (isEmergency) has('put-on-hold', atOnce)
  else if (byHand && !suspending) has('put-on-hold')
  // Whoever can suspend somebody can end that.
  if (found.has('put-on-hold')) has('take-off-hold')

  if (isAssembly && expelling) has('end-membership', expelling)
  else if (byHand && !expelling) has('end-membership')
  if (isVoted ? isAssembly : byHand) has('change-tier')
  return found
}

/** What a count of the votes says, by the names the documents have for it. */
const countedIn = ({ for: inFavor, against, present, entitled }: Vote): Facts => ({
  'votes-for': inFavor,
  'votes-against': against,
  'votes-cast': inFavor + against,
  'members-present': present,
  'members-taking-part': present,
  'voting-members': entitled,
  'executive-approving': inFavor,
})
const OF_THE_VOTE: readonly string[] = Object.keys(countedIn({ for: 0, against: 0, present: 0, entitled: 0 }))

/** Something that the documents ask, as somebody at the meeting is asked it. Whether it is needed turns on the rest: what is missing is said once it is. */
const askOf = async ({ id, type, label, help, unit, choices = [] }: AskedFact, say: Say): Promise<Ask> => ({
  name: boxOfFact(id),
  title: label,
  ...(help ? { help } : {}),
  ...(type === 'yes-no'
    ? { kind: 'one-of', options: [{ value: 'yes', title: await say('yes') }, { value: 'no', title: await say('no') }] }
    : type === 'choice'
      ? { kind: 'one-of', options: choices.map((choice) => ({ value: choice.id, title: choice.label })) }
      : { kind: 'amount', ...(unit ? { unit } : {}) }),
  optional: true,
})

const asksOf = async (action: ActionId, { rule, settles }: Right, rules: MeetingRules, say: Say, applicants: readonly Application[]): Promise<Ask[]> => {
  const facts = async (all: readonly AskedFact[], known: readonly string[]) => Promise.all(all.filter(({ id }) => !known.includes(id)).map((fact) => askOf(fact, say)))
  if (action === 'accept-applicant') {
    const options = await Promise.all(applicants.map(async ({ sub, name }) => ({ value: sub, title: toldName(name) ?? (await say('no-name')) })))
    // That somebody handed theirs in is known here.
    return [{ name: 'applicant', kind: 'one-of', title: await say('who'), options }, ...(await facts(rules.joining, [...settles, 'form-completed']))]
  }
  const [member, because]: Ask[] = [
    { name: 'member', kind: 'person', title: await say('who') },
    { name: 'because', kind: 'words', title: await say('why') },
  ]
  if (action === 'change-tier') return [member, { name: 'status', kind: 'one-of', title: await say('status-now'), options: [{ value: 'active', title: await say('active') }, { value: 'probationary', title: await say('probationary') }] }, because]
  return [member, because, ...(action === 'put-on-hold' ? [{ name: 'until', kind: 'date', title: await say('until'), optional: true } as const] : []), ...(await facts(rule?.facts ?? [], OF_THE_VOTE))]
}

/** What whoever meets can have this service do. */
export const actionsFor = async (site: Site, body: Body, say: Say): Promise<MeetingAction[]> => {
  const rules = await meetingRules(site)
  if (rules === undefined) throw unavailable()
  if (rules === null) return []
  const rights = await rightsOf(site, rules, await whoMeets(site, body))
  // Who is waiting is only looked up for somebody who may know.
  const applicants = rights.has('accept-applicant') ? await applicationsOf(site.tenant) : []
  return Promise.all([...rights].map(async ([id, right]) => ({ id, title: await say(id), undo: isUndone(id), asks: await asksOf(id, right, rules, say, applicants) })))
}

/** What is to be done, where the documents let whoever met decide it. */
export type Planned =
  /** `application` is as they were looked over: none for somebody who is a member already. `known` is what this service could tell of them by itself. */
  | { is: 'accepting'; applicant: string; application?: Application; known: readonly string[]; status: AdmittedStatus }
  | { is: 'changing'; member: string; to: 'suspended' | 'before' | 'lapsed' | AdmittedStatus; because: string; until: string | null }

/** One of them, as what it is asked for; undefined where it can't be that. */
const readAs = (kind: Ask['kind'], value: string | number, options: Ask['options']): string | number | undefined => {
  const text = String(value)
  if (kind === 'amount') return typeof value === 'number' ? value : numberIn(value)
  if (kind === 'date') return isDay(text) ? text : undefined
  if (kind === 'one-of') return options?.find((option) => option.value === text)?.value
  const words = kind === 'words' ? wordsOf(text) : text
  return words !== '' && words.length <= (kind === 'words' ? LONGEST_REASON : LONGEST_ACCOUNT) ? words : undefined
}
const LONGEST_ACCOUNT = 255

/** What was told for what an action asks, each as that is; and the titles of what is missing, or is not as it is asked for. */
const toldIn = (asks: readonly Ask[], values: Said['values'], heldOn: string): { told: Record<string, string | number>; left: string[] } => {
  const [told, left]: [Record<string, string | number>, string[]] = [{}, []]
  // Whoever waited as the list was asked for may no longer: that is looked into, and said, by itself.
  for (const { name, kind, title, options, optional } of asks.map((ask): Ask => (ask.name === 'applicant' ? { ...ask, kind: 'person' } : ask))) {
    const value = values[name]
    if (value === undefined || value === '') {
      if (!optional) left.push(title)
      continue
    }
    const text = String(value)
    const read = readAs(kind, value, options)
    const is = kind === 'date' && String(read) <= heldOn ? undefined : read
    if (is === undefined) left.push(title)
    else told[name] = is
  }
  return { told, left }
}

const factsOf = (told: Record<string, string | number>, facts: readonly AskedFact[]): Facts =>
  Object.fromEntries(facts.flatMap(({ id, type }) => (Object.hasOwn(told, boxOfFact(id)) ? [[id, type === 'yes-no' ? told[boxOfFact(id)] === 'yes' : told[boxOfFact(id)]]] : [])))

type No = ActionAnswer & { state: 'Refused' }

/** Why it isn't done. */
export const refused = async (say: Say, reason: string, word: Word, args?: Parameters<Say>[1], by?: ActionAnswer['by']): Promise<No> => ({ state: 'Refused', reason, message: await say(word, args), ...(by && by.length > 0 ? { by } : {}) })

/** What the documents say against it, each a sentence of its own; or by what they do, where that gives no reason. */
const notByThem = (say: Say, reasons: readonly string[], by: NonNullable<ActionAnswer['by']>): Promise<No> =>
  refused(say, 'DocumentsSayNo', 'documents-say-no', { reasons: (reasons.length > 0 ? reasons : by.map(({ title }) => title)).join(' ') }, by)

/** Whether the vote that there was is enough, by what the documents ask of one of those who decide for everybody. */
const voteFalls = async (rules: MeetingRules, { isAssembly }: Meeting, vote: Vote | undefined, say: Say): Promise<No | undefined> => {
  if (!vote) return undefined
  if (vote.for <= vote.against) return refused(say, 'NotCarried', 'not-carried')
  if (!isAssembly) return undefined
  let counted: Facts = countedIn(vote)
  for (const what of ['quorum', 'deciding'] as const) {
    const rule = rules.ruleOf(what)
    if (!rule) continue
    // What it asks besides is for whoever ran the meeting to have seen to.
    const known = Object.fromEntries(rule.facts.map(({ id, type }) => [id, counted[id] ?? (type === 'yes-no' ? true : type === 'choice' ? '' : Number.MAX_SAFE_INTEGER)]))
    const answer = await rule.decide(known)
    if (!answer) throw unavailable()
    if (!answer.isAllowed) return notByThem(say, answer.reasons, answer.by)
    if (what === 'quorum') counted = { ...counted, 'quorum-present': true }
  }
  return undefined
}

/** Somebody whom a decision made a member before it is put right: as they were looked over then, for they no longer ask to join. */
export type Accepted = { application: Application; known: string[] | undefined }

/** Whether somebody can be accepted, by all that joining asks: what is known of them, what was confirmed before, and what the meeting says. */
const lookOver = async (site: Site, rules: MeetingRules, { settles }: Right, { uid }: Said, told: Record<string, string | number>, say: Say, before?: Accepted): Promise<No | Planned> => {
  const applicant = String(told.applicant)
  const then = before?.application.sub === applicant ? before : undefined
  if (!then && (await findMember(site.tenant, applicant))) return { is: 'accepting', applicant, known: [], status: 'active' }
  const application = then?.application ?? (await findApplication(site.tenant, applicant))
  if (!application || application.declinedAt) return refused(say, 'NotWaiting', 'not-waiting')
  const at = new Date().toISOString()
  const said = { ...factsOf(told, rules.joining), ...Object.fromEntries(settles.filter((id) => rules.joining.some((fact) => fact.id === id)).map((id) => [id, true])) }
  const confirmed: Record<string, ConfirmedFact> = { ...application.confirmed, ...Object.fromEntries(Object.entries(said).map(([id, value]) => [id, { value, by: `meeting:${uid}`, at }])) }
  const looked = { ...application, confirmed }
  // What could be told of them then is not there of what was written down before it was kept: it is what can be told now.
  const knownThen = then && (then.known ?? (await applicantOf(site, looked, 'Preview')).known)
  const { admission, email, changing, known }: Pick<Applicant, 'admission' | 'email' | 'known'> & { changing?: boolean } = knownThen
    ? { admission: await admissionOf(site, looked, 'Confirm', Object.fromEntries(knownThen.map((id) => [id, true]))), known: knownThen }
    : await applicantOf(site, looked, 'Confirm')
  if (changing) return refused(say, 'StillChanging', 'still-changing')
  if (email) return refused(say, 'AddressUnproven', 'address-unproven')
  if (!admission) throw unavailable()
  if (!admission.allowed) {
    const isKnown = (id: string) => Object.hasOwn(confirmed, id) || known.includes(id)
    const no = admission.requirements.filter(({ met, facts }) => !met && facts.every(isKnown))
    if (no.length > 0) return notByThem(say, no.map(({ words }) => words), rules.joiningBy(no.map(({ id }) => id)))
    return refused(say, 'NotAllSaid', 'not-all-said', { what: admission.facts.filter(({ id }) => !isKnown(id)).map(({ label }) => label) })
  }
  return { is: 'accepting', applicant, application, known, status: await startingStatus(site) }
}

/** What a decision comes to here, by the documents: what is to be done, or why it isn't. `before` is whom this decision made a member, where it is put right. */
export const planOf = async (site: Site, said: Said, say: Say, before?: Accepted): Promise<No | Planned> => {
  const rules = await meetingRules(site)
  if (rules === undefined) throw unavailable()
  const who = rules && (await whoMeets(site, said.meeting.body))
  const right = who && (await rightsOf(site, rules, who)).get(said.action)
  if (!right) return refused(say, 'NotTheirsToDecide', 'not-theirs')
  const { told, left } = toldIn(await asksOf(said.action, right, rules, say, []), said.values, said.meeting.heldOn)
  if (left.length > 0) return refused(say, 'NotAllSaid', 'not-all-said', { what: left })
  const falls = await voteFalls(rules, who, said.vote, say)
  if (falls) return falls

  if (said.action === 'accept-applicant') return lookOver(site, rules, right, said, told, say, before)
  const member = String(told.member)
  if (right.rule) {
    const { facts, decide } = right.rule
    const known: Facts = { ...factsOf(told, facts), ...Object.fromEntries(Object.entries(said.vote ? countedIn(said.vote) : {}).filter(([id]) => facts.some((fact) => fact.id === id))) }
    const answer = await decide(known, { sub: member })
    if (!answer) throw unavailable()
    if (answer.missing.some((id) => OF_THE_VOTE.includes(id))) return refused(say, 'VoteNotCounted', 'vote-not-counted', undefined, answer.by)
    if (answer.missing.length > 0) return refused(say, 'NotAllSaid', 'not-all-said', { what: facts.filter(({ id }) => answer.missing.includes(id)).map(({ label }) => label) })
    if (!answer.isAllowed) return notByThem(say, answer.reasons, answer.by)
  }
  const to = said.action === 'put-on-hold' ? 'suspended' : said.action === 'take-off-hold' ? 'before' : said.action === 'end-membership' ? 'lapsed' : (told.status as AdmittedStatus)
  return { is: 'changing', member, to, because: String(told.because), until: told.until === undefined ? null : String(told.until) }
}

const LISTED: Pick<Listed<Body>, 'kind' | 'typ' | 'from' | 'path' | 'read'> = {
  kind: 'MeetingActionList',
  typ: 'fg-action+jwt',
  from: ['meetings'],
  path: 'meetingactions',
  read: ({ body }: JWTPayload) => (isBody(body) ? { about: body } : 'The token says who meets, as `body`: membership, board, executive, officers, or committee: and what a committee goes by.'),
}

export const listMeetingActions = (request: Request, segment: unknown, say: Say): Promise<Response> => listedFor(request, segment, { ...LISTED, list: (site, body) => actionsFor(site, body, say) })

const MOST_VALUES = 100
const LONGEST_VALUE = 4000
const isCount = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0

/** What is told, or what is wrong with it. `at` is where the service that tells it is. */
export const readResult = ({ uid, revision, meeting, action, values = {}, vote, approved = false, ...others }: Record<string, unknown>, { url: at }: { url: string }): Said | string => {
  const [unknown] = Object.keys(others)
  if (unknown !== undefined) return `spec.${unknown} means nothing here.`
  const decided = decidedIn({ uid, revision, meeting }, at)
  if (typeof decided === 'string') return decided
  if (!isAction(action)) return `spec.action is one of those that are offered: ${ACTIONS.join(', ')}.`
  const isValue = (value: unknown): value is string | number => (typeof value === 'string' && value.length <= LONGEST_VALUE) || (typeof value === 'number' && Number.isFinite(value))
  if (!isObject(values) || Object.keys(values).length > MOST_VALUES || !Object.values(values).every(isValue)) return 'spec.values has what the action asks for, each by its name, as text or as a number; and nothing where it was not decided after all.'
  if (typeof approved !== 'boolean') return 'spec.approved is true once the minutes are approved.'
  if (vote === undefined) return { ...decided, action, values: values as Said['values'], approved }
  const { for: inFavor, against, present, entitled } = isObject(vote) ? vote : {}
  if (!isCount(inFavor) || !isCount(against) || !isCount(present) || !isCount(entitled)) return 'spec.vote is there where it was counted, with for, against, present and entitled as whole numbers.'
  if (inFavor + against > present || present > entitled) return 'spec.vote has no more votes than there were people present, and no more present than have a vote.'
  return { ...decided, action, values: values as Said['values'], vote: { for: inFavor, against, present, entitled }, approved }
}
