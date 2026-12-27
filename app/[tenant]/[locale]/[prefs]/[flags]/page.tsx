import { Fragment, type ReactNode } from 'react'
import { Alert } from '@fairgarden/design/feedback/alert'
import { Button } from '@fairgarden/design/actions/button'
import { Link as TextLink } from '@fairgarden/design/actions/link'
import { standingOf, type EmailNeed } from '@fairgarden/members/lib/admission'
import { advisingNow } from '@fairgarden/members/lib/advisors'
import { isConfirmer } from '@fairgarden/members/lib/confirmer'
import type { Gender } from '@fairgarden/members/lib/gender'
import { isAskedByFriend } from '@fairgarden/members/lib/friends'
import { countAsked, minutesOfYear } from '@fairgarden/members/lib/hours'
import { duesStandOf } from '@fairgarden/members/lib/dues'
import { shownOf } from '@fairgarden/members/lib/dues-ways'
import { dayIn, lengthIn, yearNow } from '@fairgarden/members/lib/hours-written'
import { href, idHref, signInHref, type Place } from '@fairgarden/members/lib/href'
import { indicators } from '@fairgarden/members/lib/indicators'
import { duesHere } from '@fairgarden/members/lib/keeper'
import { Link } from '@fairgarden/members/lib/link'
import { listAccess } from '@fairgarden/members/lib/list-access'
import { claimedOf, metBy } from '@fairgarden/members/lib/meetings'
import type { PageProps } from '@fairgarden/members/lib/member-page'
import { countApplications, nameOf } from '@fairgarden/members/lib/members'
import { seenName } from '@fairgarden/members/lib/names'
import { notHereYet } from '@fairgarden/members/lib/organization'
import { startingStatus, whoConfirms } from '@fairgarden/members/lib/policy'
import { procedureUrl } from '@fairgarden/members/lib/policy-deliveries'
import { remindersFor } from '@fairgarden/members/lib/reminders'
import { isKeptByAdvisor } from '@fairgarden/members/lib/roll-keeper'
import type { Session } from '@fairgarden/members/lib/session'
import type { Site } from '@fairgarden/members/lib/site'
import { inStanding } from '@fairgarden/members/lib/standing'
import { DuesLine } from '@fairgarden/members/lib/ui/DuesState'
import { FriendAsks } from '@fairgarden/members/lib/ui/FriendAsks'
import { HoursLine } from '@fairgarden/members/lib/ui/HoursLine'
import { LanguageSwitch } from '@fairgarden/members/lib/ui/LanguageSwitch'
import { MembershipFacts } from '@fairgarden/members/lib/ui/MembershipFacts'
import { Reminders } from '@fairgarden/members/lib/ui/Reminders'
import { Note, Page, Section, Stack } from '@fairgarden/members/lib/ui/Page'
import { PolicyNote } from '@fairgarden/members/lib/ui/PolicyNote'
import { Requirements } from '@fairgarden/members/lib/ui/Requirements'
import { askedIn } from '@fairgarden/members/lib/unread'
import { viewerOf } from '@fairgarden/members/lib/viewer'
import { Locale } from './_locales'
import { join, stopAdvising, withdraw } from './actions'
import { away as putAway } from './reminders/actions'
import { SentNotice } from './roll/_ui/InvitationNotices'
import { NotHereYet } from './roll/_ui/NotHereYet'
import { NotOpen, SetUp } from './roll/_ui/SetUp'
import { sayWhetherMet, takeBack } from './tag/actions'
import { DidYouMeet, NotConfirmedYet } from './tag/_ui/Meetings'

/** What `?error=` says, by its code. */
const ERRORS: Record<string, ReactNode> = {
  access_denied: <Locale.ErrorAccessDenied />,
  expired: <Locale.ErrorExpired />,
  sign_in_failed: <Locale.ErrorSignInFailed />,
  referral_unavailable: <Locale.ErrorReferralUnavailable />,
  unavailable: <Locale.JoiningUnavailable />,
  kept_for_later: <Locale.ErrorKeptForLater />,
  session_ended: <Locale.ShowingUnfinished />,
  unreachable: <Locale.AccountUnreachable />,
}

/** What members itself asks before someone joins, in the page's language; the organization's own requirements are in its words. */
const EMAIL_NEEDS: Record<EmailNeed, ReactNode> = {
  unshared: <Locale.JoinEmailUnshared />,
  unverified: <Locale.JoinEmailUnverified />,
}

type Search = { error?: string; referral?: string; sent?: string; failed?: string }

/** Where someone manages what the id service keeps about them. */
const accountHref = (site: Site, place: Place) => idHref(site.issuer, '/account', place.locale)

function ErrorAlert({ error }: { error?: string }) {
  if (!error) return null
  return (
    <Alert
      status="warning"
      statusLabel={<Locale.StatusWarning />}
      title={error === 'session_ended' ? <Locale.YouAreSignedOut /> : <Locale.ErrorTitle />}
    >
      {ERRORS[error] ?? <Locale.ErrorUnknown />}
    </Alert>
  )
}

/**
 * Someone signed in who is not a member yet: what joining takes here, how far
 * along they are, and the button to ask. Where the organization asks for more
 * than this service can tell, asking is the start of it, and somebody there
 * confirms the rest.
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
  const { allowed, email, admission, canAsk, toFill, application, turnedDownAt, answered, referrer, referralUnavailable } = await standingOf(site, session, 'Preview', search.referral)
  const returnTo = search.referral ? `/?referral=${encodeURIComponent(search.referral)}` : '/'
  // An address they have not verified is not shared, so then it is their name.
  const who = session.email ?? session.name
  const requirements = allowed ? [] : (admission?.requirements ?? [])
  // Somebody has to confirm what is left, so who that is is worth knowing.
  const [status, confirmer, met] = await Promise.all([allowed ? startingStatus(site) : undefined, canAsk ? whoConfirms(site) : undefined, metBy(site.tenant, session.sub)])
  // With a link they did not have when they asked.
  const bringsReferral = Boolean(application && !application.referredBy && referrer)

  return (
    <Page
      title={<Locale.BecomeAMember />}
      lede={
        status ? (
          <Locale.JoinLede status={status} />
        ) : application ? (
          <Locale.AskedToJoin day={dayIn(place.locale ?? 'en', application.appliedAt)} />
        ) : requirements.length > 0 && !email ? (
          <Locale.JoinAsksLede />
        ) : undefined
      }
    >
      <ErrorAlert error={search.error} />
      {turnedDownAt ? (
        <Alert status="info" statusLabel={<Locale.StatusInformation />} title={<Locale.TurnedDown day={dayIn(place.locale ?? 'en', turnedDownAt)} />}>
          <Locale.TurnedDownNote />
        </Alert>
      ) : null}
      {referralUnavailable && !search.error ? <ErrorAlert error="referral_unavailable" /> : null}
      {/* Only the name the referrer prefers, where they have one: the other can be their legal name, and links get passed on. */}
      {referrer ? (
        <Note>
          {seenName(referrer.nickname) ? (
            <Locale.ReferredBy name={seenName(referrer.nickname)!} />
          ) : (
            <Locale.ReferredBySomeone />
          )}
        </Note>
      ) : null}
      <NotConfirmedYet met={met} action={takeBack.bind(null, place)} again={href('/', place)} />
      {email ? (
        <Stack tight>
          <Alert status="warning" statusLabel={<Locale.StatusWarning />} title={<Locale.JoinBlockedLede />}>
            {EMAIL_NEEDS[email]}
          </Alert>
          <Stack row>
            {email === 'unshared' ? (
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
        </Stack>
      ) : null}
      {requirements.length > 0 ? <Requirements requirements={requirements} /> : null}
      {!allowed && !email && !admission && !search.error ? <Alert status="danger" statusLabel={<Locale.StatusError />} title={<Locale.JoiningUnavailable />} /> : null}
      {toFill ? (
        <>
          <Stack row>
            <Button variant="solid" size="lg" render={<Link href={search.referral ? `/join?${new URLSearchParams({ referral: search.referral })}` : '/join'} />} nativeButton={false}>
              {answered ? <Locale.GoOnWithApplication /> : <Locale.FillInApplication />}
            </Button>
          </Stack>
          <Note>
            <Locale.FillInApplicationNote />
          </Note>
        </>
      ) : null}
      {allowed || (canAsk && (!application || bringsReferral)) ? (
        <form action={join.bind(null, place)}>
          {referrer && !referralUnavailable && search.referral ? <input type="hidden" name="referral" value={search.referral} /> : null}
          <Button type="submit" variant="solid" size="lg">
            {allowed ? <Locale.Join /> : bringsReferral ? <Locale.AddReferral /> : <Locale.AskToJoin />}
          </Button>
        </form>
      ) : null}
      {canAsk ? (
        <Note>
          {application ? <Locale.AskedToJoinNote /> : <Locale.AskToJoinNote />}
          {confirmer ? (
            <>
              {' '}
              <Locale.WhoToAsk who={confirmer} />
            </>
          ) : null}
        </Note>
      ) : null}
      {application || answered ? (
        <Stack row>
          {answered?.handedInAt ? (
            <Button render={<Link href="/join" />} nativeButton={false}>
              <Locale.ChangeMyAnswers />
            </Button>
          ) : null}
          <form action={withdraw.bind(null, place)}>
            <Button type="submit" variant="text">
              {application ? <Locale.WithdrawRequest /> : <Locale.DeleteMyAnswers />}
            </Button>
          </form>
        </Stack>
      ) : null}
      <PolicyNote>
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
 * The first page of somebody who helps the organization from outside it. What
 * they do for it is in procedure; here is what they are, and the way out.
 */
async function AdvisorPage({ site, place, name, search, gender, who }: { site: Site; place: Place; name: string; search: Search; gender: Gender; who: string | null }) {
  const procedure = procedureUrl(site)
  const away = (await isKeptByAdvisor(place.tenant)) ? await notHereYet(site.tenant) : []
  return (
    <Page eyebrow={<bdi>{name}</bdi>} title={<Locale.YouAdvise />} lede={<Locale.YouAdviseLede />}>
      <ErrorAlert error={search.error} />
      <SentNotice sent={search.sent} failed={search.failed} />
      {procedure ? (
        <Stack row>
          <Button variant="solid" size="lg" render={<a href={procedure} />} nativeButton={false}>
            <Locale.OpenProcedure />
          </Button>
        </Stack>
      ) : null}
      <NotHereYet waiting={away.length} note={<Locale.YouKeepList />} />
      <form action={stopAdvising.bind(null, place)}>
        <Stack tight>
          <Note>
            <Locale.StopAdvisingNote />
          </Note>
          <Stack row>
            <Button type="submit" variant="text">
              <Locale.StopAdvising />
            </Button>
          </Stack>
        </Stack>
      </form>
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
  const { site, session, member, advisor, settingUp } = await viewerOf(tenant)
  const { referral, ...others } = await searchParams
  const search = { ...others, referral: askedIn(referral) }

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
  if (settingUp?.theirs) return <SetUp site={site} place={place} session={session} kind={settingUp.kind} advises={settingUp.advises} search={search} />
  if (settingUp && !member) return <NotOpen />
  if (advisor) return <AdvisorPage site={site} place={place} name={advisor.name} search={search} gender={gender} who={session.email ?? session.name} />
  if (!member) return <JoinPage site={site} place={place} session={session} search={search} gender={gender} />

  const [advising, confirms, minutes, asked, claimed, met, isFriendAsking, dues, reminders] = await Promise.all([
    advisingNow(site.tenant),
    isConfirmer(tenant),
    minutesOfYear(site.tenant, member.sub, yearNow()),
    inStanding(member) ? countAsked(site.tenant, member.sub) : 0,
    inStanding(member) ? claimedOf(site.tenant, member.sub) : [],
    metBy(site.tenant, member.sub),
    inStanding(member) && (await listAccess(tenant)).isOpen ? isAskedByFriend(site.tenant, member.sub) : false,
    duesHere(tenant).then(async (said) => said && shownOf((await duesStandOf(site.tenant, member, said)).stand)),
    inStanding(member) ? remindersFor(site, member) : [],
  ])
  const [waiting, away] = confirms ? await Promise.all([countApplications(site.tenant), notHereYet(site.tenant)]) : [0, []]

  return (
    <Page title={<Locale.Membership />} lede={nameOf(member)}>
      <ErrorAlert error={search.error} />
      <SentNotice sent={search.sent} failed={search.failed} />
      {/* In what stands in for this page as well, as all of these are. */}
      <Reminders
        reminders={reminders}
        locale={locale}
        away={(id, button) => (
          <form action={putAway.bind(null, place, id)}>
            <input type="hidden" name="whose" value={member.id} autoComplete="off" />
            {button}
          </form>
        )}
      />
      <MembershipFacts status={member.status} joinedAt={member.joinedAt} roles={member.roles} />
      <Note>
        <Locale.MembershipNote />{' '}
        <TextLink render={<Link href="/status" />}>
          <Locale.SeeYourStatus />
        </TextLink>
      </Note>
      <HoursLine sum={<Locale.HoursThisYear length={lengthIn(locale, minutes)} />} isAsked={asked > 0} />
      {dues ? <DuesLine {...dues} /> : null}
      {/* These three have a place in what stands in for this page too: they are there from the start, and move nothing as they come. */}
      <DidYouMeet claimed={claimed} action={sayWhetherMet.bind(null, place)} again={href('/', place)} />
      {isFriendAsking ? <FriendAsks /> : null}
      <NotConfirmedYet met={met} action={takeBack.bind(null, place)} again={href('/', place)} />
      {waiting > 0 ? (
        <Section title={<Locale.Applicants />}>
          <p>
            <Locale.PeopleWaiting waiting={waiting} />
          </p>
          <Stack row>
            <Button render={<Link href="/applicants" />} nativeButton={false}>
              <Locale.SeeApplicants />
            </Button>
          </Stack>
        </Section>
      ) : null}
      <NotHereYet waiting={away.length} />
      {/* For every member to know: they read what is not for anybody outside. */}
      {advising.length > 0 ? (
        <Section title={<Locale.Advisors />}>
          <p>
            {advising.map(({ name, organization }, index) => (
              <Fragment key={index}>
                {index > 0 ? ', ' : null}
                <bdi>{organization ? `${name} (${organization})` : name}</bdi>
              </Fragment>
            ))}
          </p>
          <Note>
            <Locale.AdvisorsNote />
          </Note>
        </Section>
      ) : null}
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
