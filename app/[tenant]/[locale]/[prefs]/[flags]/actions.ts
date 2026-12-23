'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { applicantOf, factsIn, standingOf } from '@fairgarden/members/lib/admission'
import { findAdvisor, noLongerAdvises } from '@fairgarden/members/lib/advisors'
import { answersIn, forgetAnswers, keepAnswers, valuesOf } from '@fairgarden/members/lib/answers'
import { inStanding } from '@fairgarden/members/lib/confirmer'
import { href, type Place } from '@fairgarden/members/lib/href'
import {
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
  updateProfile,
  withdrawApplication,
} from '@fairgarden/members/lib/members'
import { isBeingSetUp, organizationOf } from '@fairgarden/members/lib/organization'
import { applicationForm, lastApplicationForm, mayConfirm, startingStatus, unansweredIn } from '@fairgarden/members/lib/policy'
import { currentSession, type Session } from '@fairgarden/members/lib/session'
import { signInAgain } from '@fairgarden/members/lib/signals'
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

/** Save what a member tells the community about themselves. What went wrong is the form's to say, in the page's language. */
export async function saveProfile(place: Place, values: Record<string, unknown>): Promise<{ error?: 'session-ended' }> {
  const site = await siteOf(place.tenant)
  const session = await currentSession(site)
  if (!session) return { error: 'session-ended' }
  await updateProfile(site.tenant, session.sub, {
    nickname: clean(values.nickname, 60),
    bio: clean(values.bio, 1000),
  })
  revalidatePath(href('/profile', place))
  return {}
}

/** Make somebody a member. One who has advised the organization is known to its other services for that, until they sign in there again. */
const admit = async (site: Site, joining: Joining, how?: { asked: boolean }) => {
  const advised = await findAdvisor(site.tenant, joining.sub)
  await admitMember(site.tenant, joining, how)
  if (advised) await signInAgain(site, joining.sub)
}

/** An advisor stops being one. */
export async function stopAdvising(place: Place): Promise<void> {
  const site = await siteOf(place.tenant)
  const session = await currentSession(site)
  if (!session) redirect(href('/?error=expired', place))
  if (await noLongerAdvises(site.tenant, session.sub)) await signInAgain(site, session.sub)
  revalidatePath(href('/', place), 'layout')
  redirect(href('/', place))
}

/** `path` with one more query parameter. */
const withParam = (path: string, name: string, value: string) => {
  const url = new URL(path, 'http://members')
  url.searchParams.set(name, value)
  return `${url.pathname}${url.search}`
}

/**
 * Ask to join. The policy decides again, now that they have asked: they are a
 * member at once where nothing is left to do, or they are kept as somebody
 * waiting where the rest is for somebody else to confirm. Otherwise the page
 * shows why not, as it did before they asked.
 */
export async function join(place: Place, form: FormData): Promise<void> {
  const site = await siteOf(place.tenant)
  const session = await currentSession(site)
  if (!session) redirect(href('/?error=expired', place))
  // Already one: joined in another tab, or this page was stale. Or they are on the list of members, and need not ask.
  if (await memberHere(site, session)) redirect(href('/', place))
  // Nobody joins before there are rules to join by, and those who are members already have been invited.
  if (isBeingSetUp(await organizationOf(site.tenant))) redirect(href('/', place))
  return ask(place, site, session, clean(form.get('referral'), 64) ?? undefined)
}

/** Hand in the organization's application, which is asking to join. What was written is kept whether or not something is left out. */
export async function handIn(place: Place, referral: string | null, form: FormData): Promise<void> {
  const site = await siteOf(place.tenant)
  const session = await currentSession(site)
  if (!session) redirect(href('/?error=expired', place))
  if ((await memberHere(site, session)) || isBeingSetUp(await organizationOf(site.tenant))) redirect(href('/', place))
  const code = clean(referral, 64) ?? undefined
  // As it is now, whatever the page that was sent was drawn from.
  const [told, { email }] = await Promise.all([applicationForm(site), standingOf(site, session, 'Preview', code)])
  const asked = told === 'unavailable' ? lastApplicationForm(site) : told
  if (asked && !email) {
    const answered = answersIn(form, asked.questions)
    const left = await unansweredIn(site, valuesOf(answered))
    await keepAnswers(site.tenant, session.sub, answered, { handedIn: left?.length === 0 })
    if (left && left.length > 0) redirect(href(`/join?${new URLSearchParams({ ...(code ? { referral: code } : {}), left: '' })}`, place))
    if (!left) redirect(href(withParam(code ? withParam('/', 'referral', code) : '/', 'error', 'kept_for_later'), place))
  }
  // Nor could it be read what they wrote: said, rather than nothing.
  if (told === 'unavailable') redirect(href(withParam(code ? withParam('/', 'referral', code) : '/', 'error', 'unavailable'), place))
  return ask(place, site, session, code)
}

const ask = async (place: Place, site: Site, session: Session, code: string | undefined): Promise<void> => {
  const back = code ? withParam('/', 'referral', code) : '/'

  const { allowed, canAsk, application, referralUnavailable } = await standingOf(site, session, 'Join', code)
  if (!allowed && !canAsk) redirect(href(back, place))
  // A link that no longer works counts for nothing: the policy was asked
  // without it.
  const referral = referralUnavailable ? undefined : code
  try {
    if (allowed) await admit(site, { ...session, status: await startingStatus(site), referral, referredBy: application?.referredBy })
    else await applyToJoin(site.tenant, { sub: session.sub, email: session.email!, name: session.name, referral })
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
  if (!session) redirect(href('/?error=expired', place))
  if (await findMember(site.tenant, session.sub)) await forgetAnswers(site.tenant, session.sub)
  revalidatePath(href('/profile', place))
  redirect(href('/profile', place))
}

/** Take back having asked to join: it is forgotten, with what they answered. That something was decided of it stays on the record. */
export async function withdraw(place: Place): Promise<void> {
  const site = await siteOf(place.tenant)
  const session = await currentSession(site)
  if (!session) redirect(href('/?error=expired', place))
  await withdrawApplication(site.tenant, session.sub)
  revalidatePath(href('/', place))
  redirect(href('/', place))
}

/**
 * Say what an applicant has done, as whoever the organization's documents
 * leave it to. Who that is, and whether anything is left, are asked again
 * here. With nothing left, the applicant is a member.
 */
export async function confirm(place: Place, applicant: string, form: FormData): Promise<void> {
  const site = await siteOf(place.tenant)
  const session = await currentSession(site)
  if (!session) redirect(href('/?error=expired', place))
  const member = await findMember(site.tenant, session.sub)
  if (!member || !inStanding(member) || !(await mayConfirm(site, member, 'Confirm'))) redirect(href('/', place))
  const found = await findApplication(site.tenant, String(applicant))
  if (!found || found.declinedAt) redirect(href('/applicants', place))

  const { admission: asked, changing } = await applicantOf(site, found, 'Preview')
  // What they had handed in is not what they stand by now.
  if (changing) redirect(href(`/applicants/${encodeURIComponent(found.sub)}`, place))
  const application = asked && (await confirmFacts(site.tenant, found.sub, member.sub, factsIn(form, asked.facts)))
  if (!application) redirect(href('/applicants', place))
  const { admission } = await applicantOf(site, application, 'Confirm')
  const welcomed = admission?.allowed === true
  try {
    if (welcomed) await admit(site, { ...application, status: await startingStatus(site) }, { asked: true })
  } catch (error) {
    if (!(error instanceof NoLongerAskingError)) throw error
    // They took it back just now.
    revalidatePath(href('/applicants', place), 'layout')
    redirect(href('/applicants', place))
  }
  revalidatePath(href('/applicants', place), 'layout')
  redirect(href(welcomed ? withParam('/applicants', 'welcomed', application.sub) : `/applicants/${encodeURIComponent(application.sub)}`, place))
}

/** Turn an applicant down, as whoever may let them in. They are told so, and can ask again. */
export async function decline(place: Place, applicant: string): Promise<void> {
  const site = await siteOf(place.tenant)
  const session = await currentSession(site)
  if (!session) redirect(href('/?error=expired', place))
  const member = await findMember(site.tenant, session.sub)
  if (!member || !inStanding(member) || !(await mayConfirm(site, member, 'Confirm'))) redirect(href('/', place))
  const declined = await declineApplication(site.tenant, String(applicant))
  revalidatePath(href('/applicants', place), 'layout')
  redirect(href(declined ? withParam('/applicants', 'declined', String(applicant)) : '/applicants', place))
}

/** A new referral link, for a member to give someone they vouch for. */
export async function refer(place: Place): Promise<void> {
  const site = await siteOf(place.tenant)
  const session = await currentSession(site)
  if (!session) redirect(href('/?error=expired', place))
  if (!(await findMember(site.tenant, session.sub))) redirect(href('/', place))
  await createReferral(site.tenant, session.sub)
  revalidatePath(href('/referrals', place))
  redirect(href('/referrals', place))
}
