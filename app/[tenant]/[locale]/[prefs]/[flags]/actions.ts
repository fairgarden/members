'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { apply } from '@fairgarden/members/lib/admission'
import { href, type Place } from '@fairgarden/members/lib/href'
import { admitMember, createReferral, findMember, ReferralUnavailableError, updateProfile } from '@fairgarden/members/lib/members'
import { currentSession } from '@fairgarden/members/lib/session'
import { siteOf } from '@fairgarden/members/lib/site-request'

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
    pronouns: clean(values.pronouns, 40),
    bio: clean(values.bio, 1000),
  })
  revalidatePath(href('/', place))
  return {}
}

/** `path` with one more query parameter. */
const withParam = (path: string, name: string, value: string) => {
  const url = new URL(path, 'http://members')
  url.searchParams.set(name, value)
  return `${url.pathname}${url.search}`
}

/**
 * Ask to join. The policy decides again, now that they have asked; if it
 * says no, the page shows why, as it did before they asked.
 */
export async function join(place: Place, form: FormData): Promise<void> {
  const site = await siteOf(place.tenant)
  const session = await currentSession(site)
  if (!session) redirect(href('/?error=expired', place))
  // Already one: joined in another tab, or this page was stale.
  if (await findMember(site.tenant, session.sub)) redirect(href('/', place))
  const code = clean(form.get('referral'), 64) ?? undefined
  const back = code ? withParam('/', 'referral', code) : '/'

  const { admission, referralUnavailable } = await apply(session, 'Join', code)
  if (!admission.allowed) redirect(href(back, place))
  // A link that no longer works counts for nothing: the policy was asked
  // without it, and said yes.
  const referral = referralUnavailable ? undefined : code
  try {
    await admitMember(site.tenant, { ...session, status: admission.status, referral })
  } catch (error) {
    if (!(error instanceof ReferralUnavailableError)) throw error
    // Used up by someone else a moment ago.
    redirect(href(withParam(back, 'error', 'referral_unavailable'), place))
  }
  revalidatePath(href('/', place))
  redirect(href('/', place))
}

/** A new referral link, for a member to give someone they vouch for. */
export async function refer(place: Place): Promise<void> {
  const site = await siteOf(place.tenant)
  const session = await currentSession(site)
  if (!session) redirect(href('/?error=expired', place))
  if (!(await findMember(site.tenant, session.sub))) redirect(href('/', place))
  await createReferral(site.tenant, session.sub)
  revalidatePath(href('/', place))
  redirect(href('/#referrals', place))
}
