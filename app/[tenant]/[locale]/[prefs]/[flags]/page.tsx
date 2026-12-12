import type { ReactNode } from 'react'
import { Alert } from '@fairgarden/design/feedback/alert'
import { Button } from '@fairgarden/design/actions/button'
import { Tag } from '@fairgarden/design/feedback/tag'
import { apply } from '@fairgarden/members/lib/admission'
import type { Gender } from '@fairgarden/members/lib/gender'
import { idHref, signInHref, type Place } from '@fairgarden/members/lib/href'
import { indicators } from '@fairgarden/members/lib/indicators'
import type { PageProps } from '@fairgarden/members/lib/member-page'
import type { Member } from '@fairgarden/members/lib/members'
import { EMAIL_REASONS, requestedScopes } from '@fairgarden/members/lib/policy'
import type { Session } from '@fairgarden/members/lib/session'
import type { Site } from '@fairgarden/members/lib/site'
import { LanguageSwitch } from '@fairgarden/members/lib/ui/LanguageSwitch'
import { Note, Page, Section, Stack } from '@fairgarden/members/lib/ui/Page'
import { PolicyNote } from '@fairgarden/members/lib/ui/PolicyNote'
import { viewerOf } from '@fairgarden/members/lib/viewer'
import { Locale } from './_locales'
import { join } from './actions'
import styles from './home.module.css'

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
async function JoinPage({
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
    <Page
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
    </Page>
  )
}

/**
 * A member's home: their membership as the organisation records it. Who they
 * are — email, name, addresses — lives in the id service, and is only here
 * because they agreed to share it. Someone who is not a member yet is shown
 * how to become one: nothing they have not shared or verified keeps them out
 * of here.
 */
export default async function Home({ params, searchParams }: PageProps & { searchParams: Promise<Search> }) {
  const { tenant, locale } = await params
  const { prefs } = await indicators.read(params)
  const gender = prefs.gender ?? 'other'
  const place: Place = { tenant, locale }
  const { site, session, member } = await viewerOf(tenant)
  const search = await searchParams

  if (!session) {
    const returnTo = search.referral ? `/?referral=${encodeURIComponent(search.referral)}` : '/'
    return (
      <Page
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
      </Page>
    )
  }
  if (!member) return <JoinPage site={site} place={place} session={session} search={search} gender={gender} />

  return (
    <Page title={<Locale.Membership />} lede={member.nickname ?? member.name ?? member.email}>
      <ErrorAlert error={search.error} />
      <Stack row>
        <Tag>{STATUSES[member.status](gender)}</Tag>
        {member.roles.map((role) => (
          <Tag key={role}>{role}</Tag>
        ))}
      </Stack>
      <Note>
        <Locale.MemberSince joined={member.joinedAt} />
      </Note>
      <Section title={<Locale.YourAccount />}>
        <Note>
          <Locale.YourAccountNote />
        </Note>
        <Stack row>
          <Button render={<a href={accountHref(site, place)} />} nativeButton={false}>
            <Locale.ManageAccount />
          </Button>
        </Stack>
      </Section>
    </Page>
  )
}
