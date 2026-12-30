import type { Metadata } from 'next'
import { IndexRow, IndexRowMeta, IndexRows, IndexRowsList, IndexRowTitle, IndexRowTitleLink } from '@fairgarden/design/content/index-rows'
import { Button } from '@fairgarden/design/actions/button'
import { Alert } from '@fairgarden/design/feedback/alert'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { applicantOf } from '@fairgarden/members/lib/admission'
import { newcomers } from '@fairgarden/members/lib/answers'
import { confirmerOf } from '@fairgarden/members/lib/confirmer'
import { dayIn } from '@fairgarden/members/lib/hours-written'
import { Link } from '@fairgarden/members/lib/link'
import type { PageProps } from '@fairgarden/members/lib/member-page'
import { APPLICANTS_A_PAGE, applicationsOf, countApplications, findApplication, findMember, nameOf } from '@fairgarden/members/lib/members'
import { Note, Page, Section, Stack } from '@fairgarden/members/lib/ui/Page'
import { askedIn } from '@fairgarden/members/lib/unread'
import { LocaleApplicants } from './_locales'

export async function generateMetadata(): Promise<Metadata> {
  return { title: await Locale.Applicants.text() }
}

/** Everybody waiting to join, for whoever the organization's documents leave it to, or an officer. */
export default async function ApplicantsPage({ params, searchParams }: PageProps & { searchParams: Promise<{ welcomed?: string; accepted?: string; declined?: string; page?: string }> }) {
  const { locale } = await params
  const { site } = await confirmerOf({ params, searchParams }, '/applicants')
  const search = await searchParams
  const [welcomed, accepted, declined, at] = [askedIn(search.welcomed), askedIn(search.accepted), askedIn(search.declined), search.page]
  const page = at && /^[1-9]\d{0,3}$/.test(at) ? Number(at) : 1
  // By who they are, and not by what a link says they are called.
  const [newcomer, already, turnedDown, all] = await Promise.all([
    welcomed ? findMember(site.tenant, welcomed) : undefined,
    accepted ? findMember(site.tenant, accepted) : undefined,
    declined ? findApplication(site.tenant, declined) : undefined,
    countApplications(site.tenant),
  ])
  const [waiting, joined] = await Promise.all([
    applicationsOf(site.tenant, page).then((applications) => Promise.all(applications.map((application) => applicantOf(site, application, 'Preview')))),
    newcomers(site.tenant),
  ])
  return (
    <Page title={<Locale.Applicants />} lede={<LocaleApplicants.Lede />}>
      {newcomer ? <Alert status="success" statusLabel={<Locale.StatusSuccess />} title={<LocaleApplicants.Welcomed name={nameOf(newcomer) ?? newcomer.sub} />} /> : null}
      {already ? <Alert status="info" statusLabel={<Locale.StatusInformation />} title={<LocaleApplicants.Accepted name={nameOf(already) ?? already.sub} />} /> : null}
      {turnedDown?.declinedAt ? <Alert status="success" statusLabel={<Locale.StatusSuccess />} title={<LocaleApplicants.Declined name={turnedDown.name ?? turnedDown.email} />} /> : null}
      {waiting.length > 0 ? (
        <IndexRows kind="article" render={<div />}>
          <IndexRowsList id="applicants">
            {waiting.map(({ application, admission }) => (
              <IndexRow key={application.sub}>
                <IndexRowTitle render={<h2 />}>
                  <IndexRowTitleLink render={<Link href={`/applicants/${encodeURIComponent(application.sub)}`} prefetch={false} />}>
                    <bdi>{application.name ?? application.email}</bdi>
                  </IndexRowTitleLink>
                </IndexRowTitle>
                <IndexRowMeta>
                  <LocaleApplicants.AskedOn day={dayIn(locale, application.appliedAt)} />
                  {admission && admission.requirements.length > 0 ? (
                    <>
                      {' · '}
                      <LocaleApplicants.Progress done={admission.requirements.filter(({ met }) => met).length} all={admission.requirements.length} />
                    </>
                  ) : null}
                </IndexRowMeta>
              </IndexRow>
            ))}
          </IndexRowsList>
        </IndexRows>
      ) : (
        <p>
          <LocaleApplicants.Nobody />
        </p>
      )}
      {all > page * APPLICANTS_A_PAGE ? (
        <Stack row>
          {/* Not ahead of time: Next, as of 16.5, then goes to the address and leaves the page as it was. */}
          <Button render={<Link href={`/applicants?${new URLSearchParams({ page: String(page + 1) })}`} prefetch={false} />} nativeButton={false}>
            <LocaleApplicants.More />
          </Button>
        </Stack>
      ) : null}
      {joined.length > 0 ? (
        <Section title={<LocaleApplicants.Newcomers />}>
          <Note>
            <LocaleApplicants.NewcomersNote />
          </Note>
          <IndexRows kind="article" render={<div />}>
            <IndexRowsList id="newcomers">
              {joined.map((member) => (
                <IndexRow key={member.sub}>
                  <IndexRowTitle render={<h3 />}>
                    <IndexRowTitleLink render={<Link href={`/applicants/${encodeURIComponent(member.sub)}`} prefetch={false} />}>
                      <bdi>{nameOf(member) ?? member.sub}</bdi>
                    </IndexRowTitleLink>
                  </IndexRowTitle>
                  <IndexRowMeta>
                    {dayIn(locale, member.joinedAt)}
                  </IndexRowMeta>
                </IndexRow>
              ))}
            </IndexRowsList>
          </IndexRows>
        </Section>
      ) : null}
    </Page>
  )
}
