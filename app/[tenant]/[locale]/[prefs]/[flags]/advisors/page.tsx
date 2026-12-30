import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { Button } from '@fairgarden/design/actions/button'
import { IndexRow, IndexRowDek, IndexRowMeta, IndexRows, IndexRowsList, IndexRowTitle } from '@fairgarden/design/content/index-rows'
import { Alert } from '@fairgarden/design/feedback/alert'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { advisorsOf } from '@fairgarden/members/lib/advisors'
import { confirmerOf } from '@fairgarden/members/lib/confirmer'
import { dayIn } from '@fairgarden/members/lib/hours-written'
import { href, signInHref } from '@fairgarden/members/lib/href'
import { LONGEST } from '@fairgarden/members/lib/member-list'
import type { PageProps } from '@fairgarden/members/lib/member-page'
import { KeptField, KeptForm } from '@fairgarden/members/lib/ui/KeptForm'
import { Note, Page, Section, Stack } from '@fairgarden/members/lib/ui/Page'
import { LocaleAdvisors } from './_locales'
import { ask, end } from './actions'
import styles from './advisors.module.css'

export async function generateMetadata(): Promise<Metadata> {
  return { title: await Locale.Advisors.text() }
}

/** What `?said=` says, by its code. */
const SAID: Record<string, ReactNode> = { sent: <LocaleAdvisors.InvitationSent />, ended: <LocaleAdvisors.Ended /> }

const NotAsked = ({ children }: { children: ReactNode }) => <Alert status="danger" statusLabel={<Locale.StatusError />} title={children} />

/** Why nobody was asked, where that is about no box of the form. */
const NOT_ASKED: Record<string, ReactNode> = {
  'not-sent': (
    <NotAsked>
      <LocaleAdvisors.InvitationNotSent />
    </NotAsked>
  ),
  'too-many': (
    <NotAsked>
      <LocaleAdvisors.TooMany />
    </NotAsked>
  ),
}

/** Who helps the organization from outside it, for whoever lets people in: ending it, and asking somebody else to. */
export default async function AdvisorsPage({ params, searchParams }: PageProps & { searchParams: Promise<{ said?: string }> }) {
  const { locale } = await params
  const { site, place, member } = await confirmerOf({ params, searchParams }, '/advisors')
  const [advisors, { said }] = await Promise.all([advisorsOf(site.tenant), searchParams])
  const notice = said && Object.hasOwn(SAID, said) ? SAID[said] : undefined
  return (
    <Page title={<Locale.Advisors />} lede={<Locale.AdvisorsNote />}>
      {notice ? <Alert status="success" statusLabel={<Locale.StatusSuccess />} title={notice} /> : null}
      {advisors.length > 0 ? (
        <IndexRows kind="article" render={<div />}>
          <IndexRowsList id="advisors">
            {advisors.map(({ id, name, organization, email, since, invitedAt }) => (
              <IndexRow key={id}>
                <IndexRowTitle id={`advisor-${id}`} render={<h2 />}>
                  <bdi>{organization ? `${name} (${organization})` : name}</bdi>
                </IndexRowTitle>
                {email ? (
                  <IndexRowDek>
                    <bdi>{email}</bdi>
                  </IndexRowDek>
                ) : null}
                <IndexRowMeta>{since ? <LocaleAdvisors.Since day={dayIn(locale, since)} /> : invitedAt ? <LocaleAdvisors.InvitedOn day={dayIn(locale, invitedAt)} /> : null}</IndexRowMeta>
                <form action={end.bind(null, place, id)} className={styles.end}>
                  <Button type="submit" size="sm" id={`end-${id}`} aria-labelledby={`end-${id} advisor-${id}`}>
                    <LocaleAdvisors.End />
                  </Button>
                </form>
              </IndexRow>
            ))}
          </IndexRowsList>
        </IndexRows>
      ) : (
        <Note>
          <LocaleAdvisors.Nobody />
        </Note>
      )}
      <Section title={<LocaleAdvisors.Ask />}>
        {/* Another one starts from an empty form. */}
        <KeptForm key={advisors.length} action={ask.bind(null, place)} whose={member.sub} ofOthers signIn={signInHref(place, '/advisors')} again={href('/advisors', place)} says={NOT_ASKED}>
          <KeptField name="name" label={<LocaleAdvisors.Name />} required maxLength={LONGEST} />
          <KeptField name="email" label={<LocaleAdvisors.Email />} type="email" required says={{ unread: <Locale.AddressUnread />, member: <LocaleAdvisors.IsMember /> }} />
          <KeptField name="organization" label={<LocaleAdvisors.Organization />} marker={<Locale.Optional />} note={<LocaleAdvisors.OrganizationNote />} maxLength={LONGEST} />
          <Stack row>
            <Button type="submit" variant="solid">
              <LocaleAdvisors.Invite />
            </Button>
          </Stack>
        </KeptForm>
      </Section>
    </Page>
  )
}
