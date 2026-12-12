import type { ReactNode } from 'react'
import { Alert } from '@fairgarden/design/feedback/alert'
import { Button } from '@fairgarden/design/actions/button'
import { Tag } from '@fairgarden/design/feedback/tag'
import type from '@fairgarden/design/utils/type.module.css'
import { apply } from '@fairgarden/members/lib/admission'
import type { Gender } from '@fairgarden/members/lib/gender'
import { href, idHref, type Place } from '@fairgarden/members/lib/href'
import { indicators } from '@fairgarden/members/lib/indicators'
import { findMember, referralsOf, type Member } from '@fairgarden/members/lib/members'
import { EMAIL_REASONS, requestedScopes } from '@fairgarden/members/lib/policy'
import { currentSession, type Session } from '@fairgarden/members/lib/session'
import { siteOf } from '@fairgarden/members/lib/site-request'
import type { Site } from '@fairgarden/members/lib/site'
import ThemeToggle from '@fairgarden/members/lib/theme'
import { LanguageSwitch } from '@fairgarden/members/lib/ui/LanguageSwitch'
import { Note, Panel, Section, Stack } from '@fairgarden/members/lib/ui/Panel'
import { Locale } from './_locales'
import { join, refer } from './actions'
import styles from './home.module.css'
import { ProfileForm } from './ProfileForm'

// Who is signed in decides everything here, so every request renders afresh:
// serving many tenants, no variant is built ahead for Next to learn that from.
export const dynamic = 'force-dynamic'

/** What `?error=` says, by its code. */
const ERRORS: Record<string, ReactNode> = {
  access_denied: <Locale.ErrorAccessDenied />,
  expired: <Locale.ErrorExpired />,
  sign_in_failed: <Locale.ErrorSignInFailed />,
  referral_unavailable: <Locale.ErrorReferralUnavailable />,
}

const STATUSES: Record<Member['status'], (gender: Gender) => ReactNode> = {
  probationary: () => <Locale.MemberStatusProbationary />,
  active: (gender) => <Locale.MemberStatusActive gender={gender} />,
  lapsed: () => <Locale.MemberStatusLapsed />,
  suspended: (gender) => <Locale.MemberStatusSuspended gender={gender} />,
}

/** What members itself asks before someone joins, in the page's language; the organization's own reasons are in its words. */
const OWN_REASONS: Record<string, ReactNode> = {
  [EMAIL_REASONS.unshared]: <Locale.JoinEmailUnshared />,
  [EMAIL_REASONS.unverified]: <Locale.JoinEmailUnverified />,
}

type Search = { error?: string; referral?: string }

/** To a route handler, which is the same for every locale: never `Link`, which would fetch it. */
const signInHref = (place: Place, returnTo: string, consent = false) =>
  href(`/auth/login?${new URLSearchParams({ returnTo, ...(consent ? { consent: '' } : {}) })}`, place)

/** Where the organization's rules are shown in full: the id service's policy page, on this site. */
const policyHref = (site: Site, place: Place) => idHref(site.issuer, '/policy', place.locale)

/** Where someone manages what the id service keeps about them. */
const accountHref = (site: Site, place: Place) => idHref(site.issuer, '/account', place.locale)

function ErrorAlert({ error }: { error?: string }) {
  if (!error) return null
  return (
    <Alert
      status="warning"
      statusLabel={<Locale.StatusWarning />}
      title={<Locale.ErrorTitle />}
    >
      {ERRORS[error] ?? <Locale.ErrorUnknown />}
    </Alert>
  )
}

function SignOut({ place }: { place: Place }) {
  return (
    <form method="post" action={href('/auth/logout', place)}>
      <Button type="submit" variant="text">
        <Locale.SignOut />
      </Button>
    </form>
  )
}

/** A sentence the organization's policy decides, and the way to read it. */
function PolicyNote({ site, place, children }: { site: Site; place: Place; children: ReactNode }) {
  return (
    <Note>
      {children}{' '}
      <a href={policyHref(site, place)}>
        <Locale.ReadThePolicy />
      </a>
    </Note>
  )
}

/**
 * What members asked the id service for that it was not given: the scopes the
 * organization's rules read, which the person may have declined.
 */
const unshared = async (session: Session) => {
  const shared: Record<string, boolean> = {
    email: session.email !== undefined,
    address: Boolean(session.address),
    residential_address: Boolean(session.residentialAddress),
  }
  return (await requestedScopes(session.tenant)).filter((scope) => scope in shared && !shared[scope])
}

/**
 * Someone signed in who is not a member yet: what the organization's rules
 * say about them joining, what to do about anything in the way, and the
 * button to ask.
 */
async function JoinPanel({
  site,
  place,
  session,
  search,
  gender,
}: {
  site: Site
  place: Place
  session: Session
  search: Search
  gender: Gender
}) {
  const { admission, referrer, referralUnavailable } = await apply(session, 'Preview', search.referral)
  const returnTo = search.referral ? `/?referral=${encodeURIComponent(search.referral)}` : '/'
  const reasons = Object.entries(admission.reasons)
  const missing = admission.allowed ? [] : await unshared(session)
  // An address they have not verified is not shared, so then it is their name.
  const who = session.email ?? session.name

  return (
    <Panel
      eyebrow={<Locale.Members />}
      title={<Locale.BecomeAMember />}
      lede={
        admission.allowed ? (
          <Locale.JoinLede status={admission.status} />
        ) : (
          <Locale.JoinBlockedLede />
        )
      }
    >
      <ErrorAlert error={search.error} />
      {referralUnavailable && !search.error ? <ErrorAlert error="referral_unavailable" /> : null}
      {/* Only what the referrer tells the community: their name is theirs, and links get passed on. */}
      {referrer ? (
        <Note>
          {referrer.nickname ? (
            <Locale.ReferredBy name={referrer.nickname} />
          ) : (
            <Locale.ReferredBySomeone />
          )}
        </Note>
      ) : null}
      {reasons.length > 0 ? (
        <ul className={styles.list}>
          {reasons.map(([requirement, reason]) => (
            <li key={requirement} className={styles.reason}>
              {OWN_REASONS[reason] ?? reason}
            </li>
          ))}
        </ul>
      ) : null}
      {admission.allowed ? (
        <form action={join.bind(null, place)}>
          {referrer ? <input type="hidden" name="referral" value={search.referral} /> : null}
          <Button type="submit" variant="solid" size="lg">
            <Locale.Join />
          </Button>
        </form>
      ) : (
        <>
          <Stack row>
            {missing.length > 0 ? (
              // Asks again what to share with Members, on the id service's own page.
              <Button render={<a href={signInHref(place, returnTo, true)} />} nativeButton={false}>
                <Locale.ShareMore />
              </Button>
            ) : null}
            <Button render={<a href={accountHref(site, place)} />} nativeButton={false}>
              <Locale.GoToAccount />
            </Button>
            <Button variant="text" render={<a href={signInHref(place, returnTo)} />} nativeButton={false}>
              <Locale.CheckAgain />
            </Button>
          </Stack>
          <Note>
            <Locale.CheckAgainNote />
          </Note>
        </>
      )}
      <PolicyNote site={site} place={place}>
        <Locale.WhoMayJoin />
      </PolicyNote>
      {who ? (
        <Note>
          <Locale.SignedInAs who={who} gender={gender} />
        </Note>
      ) : null}
      <LanguageSwitch signedIn />
      <SignOut place={place} />
    </Panel>
  )
}

/** A member's referral links: each one lets one person join with them as referrer. */
async function ReferralsSection({ site, place, member }: { site: Site; place: Place; member: Member }) {
  const links = (await referralsOf(site.tenant, member.sub)).filter(
    (referral) => !referral.usedBy && referral.expiresAt > new Date()
  )
  return (
    <Section title={<Locale.ReferSomeone />}>
      <PolicyNote site={site} place={place}>
        <Locale.ReferNote />
      </PolicyNote>
      {links.length > 0 ? (
        <ul className={styles.list} id="referrals">
          {links.map((referral) => (
            <li key={referral.id} className={styles.link}>
              <span className={`${type.typeData} ${styles.url}`}>
                {`${site.url}/?referral=${referral.id}`}
              </span>
              <span className={styles.muted}>
                <Locale.ReferralUntil expires={referral.expiresAt} />
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      <form action={refer.bind(null, place)}>
        <Button type="submit">
          <Locale.CreateReferral />
        </Button>
      </form>
    </Section>
  )
}

/**
 * A member's home: their membership as the organisation records it, the
 * profile they keep, and links to refer others. Who they are — email, name,
 * addresses — lives in the id service, and is only here because they agreed
 * to share it. Someone who is not a member yet is shown how to become one:
 * nothing they have not shared or verified keeps them out of here.
 */
export default async function Home({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string; locale: string; prefs: string; flags: string }>
  searchParams: Promise<Search>
}) {
  const { tenant, locale } = await params
  const { prefs } = await indicators.read(params)
  const gender = prefs.gender ?? 'other'
  const place: Place = { tenant, locale }
  const site = await siteOf(tenant)
  const search = await searchParams
  const session = await currentSession(site)

  if (!session) {
    const returnTo = search.referral ? `/?referral=${encodeURIComponent(search.referral)}` : '/'
    return (
      <Panel
        eyebrow={<Locale.Members />}
        title={<Locale.Welcome gender={gender} />}
        lede={search.referral ? <Locale.WelcomeReferredLede /> : <Locale.WelcomeLede />}
      >
        <ErrorAlert error={search.error} />
        <Stack row>
          <Button
            variant="solid"
            size="lg"
            // A route handler that sends the browser to the id service, so a
            // full navigation rather than a client-side one.
            render={<a href={signInHref(place, returnTo)} />}
            nativeButton={false}
          >
            <Locale.SignIn />
          </Button>
        </Stack>
        <LanguageSwitch />
      </Panel>
    )
  }

  const member = await findMember(site.tenant, session.sub)
  if (!member) return <JoinPanel site={site} place={place} session={session} search={search} gender={gender} />

  return (
    <Panel
      wide
      eyebrow={<Locale.Members />}
      title={member.nickname ?? member.name ?? member.email ?? <Locale.YourProfile />}
      lede={member.email}
    >
      <ErrorAlert error={search.error} />
      <Section title={<Locale.Membership />}>
        <Stack row>
          <Tag>{STATUSES[member.status](gender)}</Tag>
          {member.roles.map((role) => (
            <Tag key={role}>{role}</Tag>
          ))}
        </Stack>
        <Note>
          <Locale.MemberSince joined={member.joinedAt} />
        </Note>
      </Section>
      <Section title={<Locale.YourProfile />}>
        <ProfileForm place={place} nickname={member.nickname} bio={member.bio} />
      </Section>
      <ReferralsSection site={site} place={place} member={member} />
      <Section title={<Locale.YourAccount />}>
        <Note>
          <Locale.YourAccountNote />
        </Note>
        <Stack row>
          <Button render={<a href={accountHref(site, place)} />} nativeButton={false}>
            <Locale.ManageAccount />
          </Button>
          <SignOut place={place} />
        </Stack>
      </Section>
      <Section title={<Locale.Appearance />}>
        <LanguageSwitch signedIn />
        <ThemeToggle />
      </Section>
    </Panel>
  )
}
