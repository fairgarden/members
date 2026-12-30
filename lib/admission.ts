import { findAnswers, type Answered, type Answers } from './answers.ts'
import { latin } from './hours-written.ts'
import { confirmedBy } from './meetings.ts'
import { findApplication, findMember, findReferral, type Application, type Member } from './members.ts'
import { applicationForm, decideAdmission, type Admission, type AskedFact, type Facts } from './policy.ts'
import { addressNow } from './people.ts'
import type { Session } from './session.ts'
import type { Site } from './site.ts'
import { whoCounts } from './standing.ts'

/**
 * Whether somebody may join, and what is left where they may not: what this
 * service asks of anyone, what the organization's documents ask, and which of
 * that somebody has confirmed since they asked to.
 */

/**
 * What this service itself asks of somebody before they join, whatever the
 * documents say: an address they have verified, so there is a way to write
 * to them.
 */
export type EmailNeed = 'unshared' | 'unverified'

const emailNeed = ({ email, emailVerified }: Pick<Session, 'email' | 'emailVerified'>): EmailNeed | undefined =>
  email === undefined ? 'unshared' : email && emailVerified ? undefined : 'unverified'

/** What this service can tell of somebody by itself, by the names the documents have for it. */
const knownOf = (referrer: Member | undefined, handedIn: boolean): Facts => ({
  ...(referrer?.status === 'active' ? { 'vouched-by-member': true } : {}),
  ...(handedIn ? { 'form-completed': true } : {}),
})

const confirmedOf = ({ confirmed }: Pick<Application, 'confirmed'>) => ({
  facts: Object.fromEntries(Object.entries(confirmed).map(([id, { value }]) => [id, value])),
  by: Object.fromEntries(Object.entries(confirmed).map(([id, { by }]) => [id, by])),
})

export interface Standing {
  /** They may be a member now, if they ask to be. */
  allowed: boolean
  /** The first thing to do, in their own account. */
  email?: EmailNeed
  /** What the documents ask, and whether each is done. Undefined where that cannot be decided. */
  admission?: Admission
  /** What is left that nobody but somebody the documents leave it to can say: so they can ask to join, and not only wait. */
  canAsk: boolean
  /** The organization has an application, and they have yet to hand theirs in: that is how they ask. */
  toFill: boolean
  /** The member whose link they came with, or asked with, or who confirmed that they met. */
  referrer?: Member
  /** They came with a link that has been used, or has expired. */
  referralUnavailable: boolean
  application?: Application
  /** When they were turned down, where they asked before and have not asked again. */
  turnedDownAt?: Date
  /** What they have answered on the organization's application so far, or handed in. */
  answered?: Answers
}

/** Where somebody signed in, who is not a member, stands. */
export const standingOf = async (site: Site, session: Session, purpose: 'Preview' | 'Join', code: string | undefined): Promise<Standing> => {
  // On the site the session was made on: a referral from another is none.
  const [asked, found, form, answered] = await Promise.all([
    findApplication(site.tenant, session.sub),
    code ? findReferral(site.tenant, code) : undefined,
    applicationForm(site),
    findAnswers(site.tenant, session.sub),
  ])
  const handedIn = Boolean(answered?.handedInAt)
  const application = asked?.declinedAt ? undefined : asked
  const referrer = whoCounts(found?.referrer, asked?.referredBy ? await findMember(site.tenant, asked.referredBy) : undefined, await confirmedBy(site.tenant, session.sub))
  const { facts, by } = confirmedOf(asked ?? { confirmed: {} })
  const email = emailNeed(session)
  // Not asked where the answer would make no difference, so nothing is decided about them that comes to nothing.
  const admission = await decideAdmission(site, { sub: session.sub, purpose: email ? 'Preview' : purpose, facts: { ...facts, ...knownOf(referrer, handedIn) }, confirmed: by })
  // Where it cannot be told what they are asked first, nobody is let in without having been asked it.
  const mayAsk = form !== 'unavailable' && admission !== undefined && (admission.allowed || admission.facts.length > 0)
  const toFill = !email && form !== undefined && !handedIn && mayAsk
  return {
    allowed: !email && !toFill && mayAsk && admission.allowed,
    ...(email ? { email } : {}),
    admission: form === 'unavailable' ? undefined : admission,
    canAsk: !email && !toFill && mayAsk && !admission.allowed,
    toFill,
    referrer,
    referralUnavailable: Boolean(code && !found),
    application,
    ...(asked?.declinedAt ? { turnedDownAt: asked.declinedAt } : {}),
    ...(answered ? { answered } : {}),
  }
}

export interface Applicant {
  application: Application
  /** Why nobody can let them in now: they had to have such an address to ask, and have to still. */
  email?: EmailNeed
  admission: Admission | undefined
  referrer?: Member
  /** What this service told the policy by itself, which nobody is asked. */
  known: string[]
  /** What they answered on the organization's application, where it has one. */
  answers?: Answered[]
  /** They are changing what they handed in, and something that needs an answer has none: nothing is decided until they hand it in again. */
  changing: boolean
}

/** Whether somebody may be let in, by what was confirmed of them, and what this service can tell of them by itself. */
export const admissionOf = (site: Site, application: Pick<Application, 'sub' | 'confirmed'>, purpose: 'Preview' | 'Confirm', known: Facts): Promise<Admission | undefined> => {
  const { facts, by } = confirmedOf(application)
  return decideAdmission(site, { sub: application.sub, purpose, facts: { ...facts, ...known }, confirmed: by })
}

/** Where somebody who asked to join stands, for whoever looks them over. */
export const applicantOf = async (site: Site, application: Application, purpose: 'Preview' | 'Confirm'): Promise<Applicant> => {
  const [referrer, answered, address] = await Promise.all([application.referredBy ? findMember(site.tenant, application.referredBy) : undefined, findAnswers(site.tenant, application.sub), addressNow(site.tenant, application)])
  const known = knownOf(referrer, Boolean(answered?.handedInAt))
  const email = emailNeed(address)
  const admission = await admissionOf(site, application, email ? 'Preview' : purpose, known)
  return { application, ...(email ? { email } : {}), admission, referrer, known: Object.keys(known), changing: Boolean(answered && !answered.handedInAt), ...(answered?.handedInAt ? { answers: answered.answers } : {}) }
}

/** A number as somebody writes one, in their own digits too; undefined where it can't be read. A comma before three digits may be that of a thousand, and is not guessed at. */
export const numberIn = (said: string): number | undefined => {
  const plain = latin(said).trim().replace(/[,\u066B](?!\d{3}$)/, '.')
  return /^(?:\d+(?:\.\d*)?|\.\d+)$/.test(plain) ? Number(plain) : undefined
}

/** What a fact is sent as. */
export const boxOfFact = (id: string): string => `fact.${id}`

/** Those that are a number, and were sent as something else. */
export const unreadIn = (form: FormData, asked: readonly AskedFact[]): string[] =>
  asked.flatMap(({ id, type }) => {
    const said = form.get(boxOfFact(id))
    return type !== 'yes-no' && type !== 'choice' && typeof said === 'string' && said.trim() !== '' && numberIn(said) === undefined ? [id] : []
  })

/** What a form says of an applicant, for the facts it was asked: null for one it says is not known yet. */
export const factsIn = (form: FormData, asked: readonly AskedFact[]): Record<string, boolean | number | string | null> =>
  Object.fromEntries(
    asked.flatMap(({ id, type, choices = [] }): [string, boolean | number | string | null][] => {
      const said = form.get(boxOfFact(id))
      // Not on the form that was sent, as where the documents have changed since it was opened: left as it is.
      if (typeof said !== 'string') return []
      if (said.trim() === '') return [[id, null]]
      if (type === 'yes-no') return [[id, said === 'yes' ? true : said === 'no' ? false : null]]
      if (type === 'choice') return choices.some((choice) => choice.id === said) ? [[id, said]] : []
      const number = numberIn(said)
      return number === undefined ? [] : [[id, number]]
    })
  )
