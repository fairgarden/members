import { Fragment, type ReactNode } from 'react'
import { Alert } from '@fairgarden/design/feedback/alert'
import { Button } from '@fairgarden/design/actions/button'
import { standingOf, type EmailNeed } from '@fairgarden/members/lib/admission'
import { advisingNow } from '@fairgarden/members/lib/advisors'
import { everybodysDues } from '@fairgarden/members/lib/dues'
import type { Gender } from '@fairgarden/members/lib/gender'
import { countMembers, everybodysMonths, latestOf, monthsOf } from '@fairgarden/members/lib/home'
import { dayIn, dayNow, monthOf, yearNow } from '@fairgarden/members/lib/hours-written'
import { href, idHref, signInHref, withQuery, type Place } from '@fairgarden/members/lib/href'
import { indicators } from '@fairgarden/members/lib/indicators'
import { duesHere, isKeeper } from '@fairgarden/members/lib/keeper'
import { Link } from '@fairgarden/members/lib/link'
import { listAccess } from '@fairgarden/members/lib/list-access'
import { metBy } from '@fairgarden/members/lib/meetings'
import { sentToSignIn, type PageProps } from '@fairgarden/members/lib/member-page'
import { nameOf, rolesHeldIn } from '@fairgarden/members/lib/members'
import { seenName } from '@fairgarden/members/lib/names'
import { notHereYet, yetToGive } from '@fairgarden/members/lib/organization'
import { isNobodyLeft, newcomersTime, startingStatus, whoConfirms } from '@fairgarden/members/lib/policy'
import { procedureUrl } from '@fairgarden/members/lib/policy-deliveries'
import { isKeptByAdvisor } from '@fairgarden/members/lib/roll-keeper'
import { wantedPage, type Session } from '@fairgarden/members/lib/session'
import type { Site } from '@fairgarden/members/lib/site'
import { inStanding } from '@fairgarden/members/lib/standing'
import { Events } from '@fairgarden/members/lib/ui/Events'
import { HomeSheet } from '@fairgarden/members/lib/ui/HomeSheet'
import { LanguageSwitch } from '@fairgarden/members/lib/ui/LanguageSwitch'
import { Note, Page, Section, Stack } from '@fairgarden/members/lib/ui/Page'
import { PolicyNote } from '@fairgarden/members/lib/ui/PolicyNote'
import { Requirements } from '@fairgarden/members/lib/ui/Requirements'
import { StatusBar } from '@fairgarden/members/lib/ui/StatusBar'
import { askedIn } from '@fairgarden/members/lib/unread'
import { viewerOf } from '@fairgarden/members/lib/viewer'
import { waitsFor } from '@fairgarden/members/lib/waits'
import { EverybodysHours, isDrawn, NothingDrawnYet } from './_home/EverybodysHours'
import { OnYourPhone } from './_home/OnYourPhone'
import { EverybodysDues, HowManyMembers, LatestHours } from './_home/Tables'
import { YourHours } from './_home/YourHours'
import { Locale } from './_locales'
import { join, stopAdvising, withdraw } from './actions'
import { rowsOf } from './events/_ui/activity'
import { happenedLately } from './events/_ui/happened'
import { SentNotice } from './roll/_ui/InvitationNotices'
import { NotHereYet } from './roll/_ui/NotHereYet'
import { NotOpen, SetUp } from './roll/_ui/SetUp'
import { takeBack } from './tag/actions'
import { NotConfirmedYet } from './tag/_ui/Meetings'

/** What `?error=` says, by its code. */
const ERRORS: Record<string, ReactNode> = {
  access_denied: <Locale.ErrorAccessDenied />,
  expired: <Locale.ErrorExpired />,
  not_kept: <Locale.ErrorNotKept />,
  sign_in_failed: <Locale.ErrorSignInFailed />,
  ended_meanwhile: <Locale.ErrorEndedMeanwhile />,
  referral_unavailable: <Locale.ErrorReferralUnavailable />,
  unavailable: <Locale.JoiningUnavailable />,
  kept_for_later: <Locale.ErrorKeptForLater />,
  session_ended: <Locale.ShowingUnfinished />,
  signed_out_here: <Locale.SignedOutHere />,
  signed_out: <Locale.ErrorSignedOut />,
  signed_out_form: <Locale.ErrorSignedOutForm />,
  unreachable: <Locale.AccountUnreachable />,
}

/** Which of them are about a session that is over, and say so first. Nothing went wrong with signing in for these: they are to do it once more. */
const SIGNED_OUT = ['session_ended', 'signed_out_here', 'signed_out', 'signed_out_form']

/** What members itself asks before someone joins, in the page's language; the organization's own requirements are in its words. */
const EMAIL_NEEDS: Record<EmailNeed, ReactNode> = {
  unshared: <Locale.JoinEmailUnshared />,
  unverified: <Locale.JoinEmailUnverified />,
}

type Search = { error?: string; referral?: string; sent?: string; failed?: string }

/** Where someone manages what the id service keeps about them. */
const accountHref = (site: Site, place: Place) => idHref(site.issuer, '/account', place.locale)

const what = (error: string): ReactNode => (Object.hasOwn(ERRORS, error) ? ERRORS[error] : <Locale.ErrorUnknown />)

/**
 * The one page there is for somebody who is not signed in: every other that is
 * for somebody sends them to the id service. It says why they are here, and
 * tries again only as they say so, for the page they were on or on the way to.
 */
async function NotSignedIn({ site, place, error, referral }: { site: Site; place: Place; error: string; referral: string | undefined }) {
  const page = (await wantedPage(site)) ?? withQuery('/', { referral })
  const isBeside = error === 'signed_out_form'
  return (
    <Page
      title={<Locale.NotSignedIn />}
      lede={
        SIGNED_OUT.includes(error) ? (
          <>
            <Locale.YouAreSignedOut /> {what(error)}
          </>
        ) : (
          what(error)
        )
      }
    >
      {error === 'signed_out_here' ? (
        <Stack tight>
          <Note>
            <Locale.SignOutThere />
          </Note>
          <Stack row>
            <Button render={<a href={accountHref(site, place)} />} nativeButton={false}>
              <Locale.GoToAccount />
            </Button>
          </Stack>
        </Stack>
      ) : null}
      <Stack row>
        {/* Beside this page where that is the way back to a form that only the browser has: the id service's own pages would be in between. */}
        <Button variant="solid" size="lg" render={<a href={signInHref(place, page)} target={isBeside ? '_blank' : undefined} />} nativeButton={false}>
          {isBeside ? <Locale.SignInNewTab /> : SIGNED_OUT.includes(error) ? <Locale.SignIn /> : <Locale.TryAgain />}
        </Button>
      </Stack>
      <LanguageSwitch />
    </Page>
  )
}

/** That something came to nothing, to somebody who is signed in all the same. */
const ErrorAlert = ({ error }: { error?: string }) =>
  error ? (
    <Alert status="warning" statusLabel={<Locale.StatusWarning />} title={<Locale.ErrorTitle />}>
      {what(error)}
    </Alert>
  ) : null

/** The same for somebody signed in. Who was signed out has signed in since, and loads this page anew: perhaps on the way back to what they wrote. */
function SaidSince({ error }: { error?: string }) {
  if (!error || !SIGNED_OUT.includes(error)) return <ErrorAlert error={error} />
  if (error !== 'signed_out_form') return null
  return (
    <Alert status="info" statusLabel={<Locale.StatusInformation />} title={<Locale.StillWritten />}>
      <Locale.StillWrittenNote />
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
  const [status, confirmer, met, nobody] = await Promise.all([allowed ? startingStatus(site) : undefined, canAsk ? whoConfirms(site) : undefined, metBy(site.tenant, session.sub), canAsk ? rolesHeldIn(site.tenant).then((held) => isNobodyLeft(site, held)) : false])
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
      <SaidSince error={search.error} />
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
      <NotConfirmedYet met={met} action={takeBack.bind(null, place, 'home')} again={href('/', place)} />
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
          {nobody ? <Locale.NobodyCanNote /> : application ? <Locale.AskedToJoinNote /> : <Locale.AskToJoinNote />}
          {confirmer && !nobody ? (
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
  const [away, toGive] = (await isKeptByAdvisor(place.tenant)) ? await Promise.all([notHereYet(site.tenant), yetToGive(site.tenant)]) : [[], []]
  return (
    <Page eyebrow={<bdi>{name}</bdi>} title={<Locale.YouAdvise />} lede={<Locale.YouAdviseLede />}>
      <SaidSince error={search.error} />
      <SentNotice sent={search.sent} failed={search.failed} />
      {procedure ? (
        <Stack row>
          <Button variant="solid" size="lg" render={<a href={procedure} />} nativeButton={false}>
            <Locale.OpenProcedure />
          </Button>
        </Stack>
      ) : null}
      <NotHereYet waiting={away.length} toGive={toGive.length} note={<Locale.YouKeepList />} />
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
 * A member's first page, and the one that is put on a phone: a bar that says
 * how they stand; what waits for them, and what they and the others did; and
 * then what there is to look at, a line first. Somebody whose membership is on
 * hold has the bar and their own hours. Someone who is not a member yet is
 * shown how to become one: nothing they have not shared or verified keeps them
 * out of here. Whoever is not signed in is sent to do that, unless it just came
 * to nothing.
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
    // Nobody signs in from a page of this service: see `lib/member-page.ts`.
    if (!search.error) return sentToSignIn(place, withQuery('/', search))
    return <NotSignedIn site={site} place={place} error={search.error} referral={search.referral} />
  }
  if (settingUp?.theirs) return <SetUp site={site} place={place} session={session} kind={settingUp.kind} advises={settingUp.advises} search={search} />
  if (settingUp && !member) return <NotOpen />
  if (advisor) return <AdvisorPage site={site} place={place} name={advisor.name} search={search} gender={gender} who={session.email ?? session.name} />
  if (!member) return <JoinPage site={site} place={place} session={session} search={search} gender={gender} />

  const [thisYear, thisMonth] = [yearNow(), Number(monthOf(dayNow()).slice(5))]
  const [months, latest] = await Promise.all([monthsOf(site.tenant, member.sub, thisYear), latestOf(site.tenant, member.sub)])
  const bar = <StatusBar name={nameOf(member)} status={member.status} joinedAt={member.joinedAt} />
  const yours = <YourHours site={site} member={member} months={months} month={thisMonth} locale={locale} />
  if (!inStanding(member)) {
    return (
      <HomeSheet bar={bar} said={<SaidSince error={search.error} />}>
        {yours}
        <LatestHours latest={latest} locale={locale} />
        <OnYourPhone />
      </HomeSheet>
    )
  }

  const [waits, keepsDues, said, { isOpen: seesList }] = await Promise.all([waitsFor(tenant), isKeeper(tenant), duesHere(tenant), listAccess(tenant)])
  const [advising, everybodys, lately, people, many] = await Promise.all([
    advisingNow(site.tenant),
    everybodysMonths(site.tenant),
    happenedLately(tenant, locale),
    keepsDues && said ? everybodysDues(site.tenant, said, newcomersTime(site), locale, thisYear) : undefined,
    seesList ? countMembers(site.tenant, thisYear) : undefined,
  ])
  return (
    <HomeSheet
      bar={bar}
      said={
        <>
          <SaidSince error={search.error} />
          <SentNotice sent={search.sent} failed={search.failed} />
        </>
      }
      events={<Events waits={waits} activity={lately && (await rowsOf(lately, locale, { name: nameOf(member), gender }))} />}
    >
      {isDrawn(everybodys) ? <EverybodysHours months={everybodys} locale={locale} /> : null}
      {yours}
      {isDrawn(everybodys) ? null : <NothingDrawnYet />}
      <LatestHours latest={latest} locale={locale} />
      {people ? <EverybodysDues people={people} locale={locale} /> : null}
      {many ? <HowManyMembers {...many} locale={locale} /> : null}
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
      <OnYourPhone />
    </HomeSheet>
  )
}
