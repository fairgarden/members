'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { after } from 'next/server'
import { applicantOf, boxOfFact, factsIn, standingOf, unreadIn } from '@fairgarden/members/lib/admission'
import { noLongerAdvises } from '@fairgarden/members/lib/advisors'
import { answersIn, forgetAnswers, keepAnswers, valuesOf } from '@fairgarden/members/lib/answers'
import { inStanding } from '@fairgarden/members/lib/standing'
import { href, type Place } from '@fairgarden/members/lib/href'
import { tellOfJoining } from '@fairgarden/members/lib/joining'
import { sentBack, type Kept } from '@fairgarden/members/lib/kept-form'
import {
  AddressUnprovenError,
  admitMember,
  applyToJoin,
  confirmFacts,
  createReferral,
  declineApplication,
  findApplication,
  findMember,
  NoLongerAskingError,
  ReferralUnavailableError,
  type Joining,
  withdrawApplication,
} from '@fairgarden/members/lib/members'
import { signInFirst, unkept } from '@fairgarden/members/lib/opened'
import { isBeingSetUp, organizationOf } from '@fairgarden/members/lib/organization'
import { applicationForm, lastApplicationForm, mayConfirm, startingStatus, unansweredIn } from '@fairgarden/members/lib/policy'
import { currentSession, type Session } from '@fairgarden/members/lib/session'
import type { Site } from '@fairgarden/members/lib/site'
import { siteOf } from '@fairgarden/members/lib/site-request'
import { memberHere } from '@fairgarden/members/lib/viewer'

/*
 * Each action is bound to where the page is — its tenant and locale — which
 * a client could change; what it acts on is the session's, which is the
 * site's own — a session from one site is none on another — so changing it
 * gets nowhere.
 */

const clean = (value: unknown, max: number): string | null => {
  const text = String(value ?? '').trim()
  return text ? text.slice(0, max) : null
}

/** Make somebody a member. */
const admit = async (site: Site, joining: Joining, how?: { asked: boolean }) => {
  await admitMember(site.tenant, joining, how)
  // Let in by somebody else, they may not be here for a while, and have a name tag from now on.
  after(() => tellOfJoining(site, joining.sub))
}

/** An advisor stops being one. */
export async function stopAdvising(place: Place): Promise<void> {
  const site = await siteOf(place.tenant)
  const session = await currentSession(site)
  if (!session) return signInFirst(place, '/')
  await noLongerAdvises(site.tenant, session.sub)
  revalidatePath(href('/', place), 'layout')
  redirect(href('/', place))
}

/** `path` with one more query parameter. */
const withParam = (path: string, name: string, value: string) => {
  const url = new URL(path, 'http://members')
  url.searchParams.set(name, value)
  return `${url.pathname}${url.search}`
}

/** The same page, for whoever came by a link of a member's. */
const withReferral = (path: string, code: string | undefined) => (code ? withParam(path, 'referral', code) : path)

/**
 * Ask to join. The policy decides again, now that they have asked: they are a
 * member at once where nothing is left to do, or they are kept as somebody
 * waiting where the rest is for somebody else to confirm. Otherwise the page
 * shows why not, as it did before they asked.
 */
export async function join(place: Place, form: FormData): Promise<void> {
  const site = await siteOf(place.tenant)
  const session = await currentSession(site)
  const code = clean(form.get('referral'), 64) ?? undefined
  if (!session) return signInFirst(place, withReferral('/', code))
  // Already one: joined in another tab, or this page was stale. Or they are on the list of members, and need not ask.
  if (await memberHere(site, session)) redirect(href('/', place))
  // Nobody joins before there are rules to join by, and those who are members already have been invited.
  if (isBeingSetUp(await organizationOf(site.tenant))) redirect(href('/', place))
  return ask(place, site, session, code)
}

/** Hand in the organization's application, which is asking to join. What was written is kept whether or not something is left out. */
export async function handIn(place: Place, referral: string | null, _before: Kept, form: FormData): Promise<Kept> {
  const code = clean(referral, 64) ?? undefined
  const page = withReferral('/join', code)
  const refused = await unkept(place, page, form)
  if (refused) return refused
  const site = await siteOf(place.tenant)
  const session = await currentSession(site)
  if (!session) return signInFirst(place, page, { wrote: true })
  if ((await memberHere(site, session)) || isBeingSetUp(await organizationOf(site.tenant))) redirect(href('/', place))
  // As it is now, whatever the page that was sent was drawn from.
  const [told, { email }] = await Promise.all([applicationForm(site), standingOf(site, session, 'Preview', code)])
  const asked = told === 'unavailable' ? lastApplicationForm(site) : told
  if (asked && !email) {
    const answered = answersIn(form, asked.questions)
    const left = await unansweredIn(site, valuesOf(answered))
    await keepAnswers(site.tenant, session.sub, answered, { handedIn: left?.length === 0 })
    if (left && left.length > 0) redirect(href(`/join?${new URLSearchParams({ ...(code ? { referral: code } : {}), left: '' })}`, place))
    if (!left) redirect(href(withParam(withReferral('/', code), 'error', 'kept_for_later'), place))
  }
  // Nor could it be read what they wrote: said, rather than nothing.
  if (told === 'unavailable') redirect(href(withParam(withReferral('/', code), 'error', 'unavailable'), place))
  return ask(place, site, session, code)
}

const ask = async (place: Place, site: Site, session: Session, code: string | undefined): Promise<never> => {
  const back = withReferral('/', code)

  const { allowed, canAsk, application, referralUnavailable } = await standingOf(site, session, 'Join', code)
  if (!allowed && !canAsk) redirect(href(back, place))
  // A link that no longer works counts for nothing: the policy was asked
  // without it.
  const referral = referralUnavailable ? undefined : code
  try {
    if (allowed) await admit(site, { ...session, status: await startingStatus(site), referral, referredBy: application?.referredBy })
    else await applyToJoin(site.tenant, { sub: session.sub, email: session.email!, name: session.name, locale: session.locale, toldAt: session.toldAt, referral })
  } catch (error) {
    if (!(error instanceof ReferralUnavailableError)) throw error
    // Used up by someone else a moment ago.
    redirect(href(withParam(back, 'error', 'referral_unavailable'), place))
  }
  revalidatePath(href('/', place))
  redirect(href('/', place))
}

/** A member has what they answered when they joined forgotten. */
export async function forgetMyAnswers(place: Place): Promise<void> {
  const site = await siteOf(place.tenant)
  const session = await currentSession(site)
  if (!session) return signInFirst(place, '/profile')
  if (await findMember(site.tenant, session.sub)) await forgetAnswers(site.tenant, session.sub)
  revalidatePath(href('/profile', place))
  redirect(href('/profile', place))
}

/** Take back having asked to join: it is forgotten, with what they answered. That something was decided of it stays on the record. */
export async function withdraw(place: Place): Promise<void> {
  const site = await siteOf(place.tenant)
  const session = await currentSession(site)
  if (!session) return signInFirst(place, '/')
  await withdrawApplication(site.tenant, session.sub)
  revalidatePath(href('/', place))
  redirect(href('/', place))
}

const applicantPage = (sub: string) => `/applicants/${encodeURIComponent(sub)}`

/**
 * Say what an applicant has done, as whoever the organization's documents
 * leave it to. Who that is, and whether anything is left, are asked again
 * here. With nothing left, the applicant is a member; but as in joining, only
 * with an address that is still proven to be theirs.
 */
export async function confirm(place: Place, applicant: string, _before: Kept, form: FormData): Promise<Kept> {
  const page = applicantPage(applicant)
  const refused = await unkept(place, page, form)
  if (refused) return refused
  const site = await siteOf(place.tenant)
  const session = await currentSession(site)
  if (!session) return signInFirst(place, page, { wrote: true })
  const member = await findMember(site.tenant, session.sub)
  if (!member || !inStanding(member) || !(await mayConfirm(site, member, 'Confirm'))) redirect(href('/', place))
  const found = await findApplication(site.tenant, String(applicant))
  if (!found || found.declinedAt) redirect(href(await backFrom(site, String(applicant)), place))

  const { admission: asked, changing } = await applicantOf(site, found, 'Preview')
  // What they had handed in is not what they stand by now.
  if (changing) redirect(href(applicantPage(found.sub), place))
  const unread = asked ? unreadIn(form, asked.facts) : []
  if (unread.length > 0) return sentBack(form, { wrong: Object.fromEntries(unread.map((id) => [boxOfFact(id), 'unread'])) })
  const application = asked && (await confirmFacts(site.tenant, found.sub, member.sub, factsIn(form, asked.facts)))
  if (!application) redirect(href(await backFrom(site, found.sub), place))
  const { admission, email } = await applicantOf(site, application, 'Confirm')
  // Their page says what is left, or that it is their address.
  let to = applicantPage(application.sub)
  if (admission?.allowed && !email) {
    try {
      await admit(site, { ...application, status: await startingStatus(site) }, { asked: true })
      to = withParam('/applicants', 'welcomed', application.sub)
    } catch (error) {
      // They took it back just now; or it was just now that their address was no longer proven.
      if (error instanceof NoLongerAskingError) to = await backFrom(site, application.sub)
      else if (!(error instanceof AddressUnprovenError)) throw error
    }
  }
  revalidatePath(href('/applicants', place), 'layout')
  redirect(href(to, place))
}

/** Back to the list from somebody who no longer asks to join. It says so where a meeting, or somebody else, made them a member meanwhile. */
const backFrom = async ({ tenant }: Site, applicant: string): Promise<string> => ((await findMember(tenant, applicant)) ? withParam('/applicants', 'accepted', applicant) : '/applicants')

/** Turn an applicant down, as whoever may let them in. They are told so, and can ask again. */
export async function decline(place: Place, applicant: string): Promise<void> {
  const site = await siteOf(place.tenant)
  const session = await currentSession(site)
  if (!session) return signInFirst(place, applicantPage(applicant))
  const member = await findMember(site.tenant, session.sub)
  if (!member || !inStanding(member) || !(await mayConfirm(site, member, 'Confirm'))) redirect(href('/', place))
  const declined = await declineApplication(site.tenant, String(applicant))
  revalidatePath(href('/applicants', place), 'layout')
  redirect(href(declined ? withParam('/applicants', 'declined', String(applicant)) : await backFrom(site, String(applicant)), place))
}

/** A new referral link, for a member to give someone they vouch for. */
export async function refer(place: Place): Promise<void> {
  const site = await siteOf(place.tenant)
  const session = await currentSession(site)
  if (!session) return signInFirst(place, '/referrals')
  if (!(await findMember(site.tenant, session.sub))) redirect(href('/', place))
  await createReferral(site.tenant, session.sub)
  revalidatePath(href('/referrals', place))
  redirect(href('/referrals', place))
}
